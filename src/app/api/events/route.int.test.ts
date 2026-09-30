import { makeSignature } from "better-auth/crypto";
import { asc, eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it } from "vitest";

import { getEventsResponseSchema } from "@/contracts/api";
import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { GET, POST } from "./route";

async function userWithCookie(id: string, email: string) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return { user, cookie: `${ctx.authCookies.sessionToken.name}=${value}` };
}

function lesson(overrides: Record<string, unknown> = {}) {
  return {
    id: uuidv7(),
    at: Date.now() - 1000,
    offsetMin: 180,
    kind: "lesson",
    ref: "u01-l1",
    data: {},
    ...overrides,
  };
}

function post(
  cookie: string | undefined,
  body: unknown,
  contentType: string | null = "application/json",
) {
  return POST(
    new Request("http://localhost:3000/api/events", {
      method: "POST",
      headers: {
        ...(contentType ? { "content-type": contentType } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function get(cookie: string | undefined) {
  return GET(
    new Request("http://localhost:3000/api/events", {
      headers: cookie ? { cookie } : {},
    }),
  );
}

describe("GET /api/events", () => {
  beforeEach(async () => {
    await resetDatabase();
    // An empty app_settings means invite mode, which refuses these test users.
    await setSignupMode("public");
  });

  it("answers 401 without a session", async () => {
    const res = await get(undefined);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("returns an empty log as { events: [] }", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await get(cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ events: [] });
  });

  it("returns only the session user's events", async () => {
    const one = await userWithCookie("u1", "u1@example.com");
    const two = await userWithCookie("u2", "u2@example.com");
    const a = lesson();
    const b = lesson({ ref: "u01-l2" });
    const c = lesson({ ref: "u02-l1" });
    await post(one.cookie, { events: [a, b] });
    await post(two.cookie, { events: [c] });

    const first = getEventsResponseSchema.parse(await (await get(one.cookie)).json());
    const second = getEventsResponseSchema.parse(await (await get(two.cookie)).json());
    expect(first.events.map((e) => e.id).sort()).toEqual([a.id, b.id].sort());
    expect(second.events.map((e) => e.id)).toEqual([c.id]);
  });

  it("orders by at, then by id, whatever the insert order", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const at = Date.now() - 60_000;
    const [lowId, highId] = [uuidv7(), uuidv7()].sort();
    const early = lesson({ at: at - 5000 });
    const tieHigh = lesson({ id: highId, at });
    const tieLow = lesson({ id: lowId, at });
    const late = lesson({ at: at + 5000 });
    await post(cookie, { events: [late, tieHigh] });
    await post(cookie, { events: [tieLow, early] });

    const body = getEventsResponseSchema.parse(await (await get(cookie)).json());
    expect(body.events.map((e) => e.id)).toEqual([early.id, lowId, highId, late.id]);
  });

  it("returns exactly what was posted, including offsetMin and optional answer", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const at = Date.now() - 60_000;
    const withAnswer = {
      id: uuidv7(),
      at,
      offsetMin: -300,
      kind: "answer",
      ref: "u01-2-03",
      data: { mode: "produce", result: "almost", rating: 2, ms: 5400, answer: "Mida se tähendab" },
    };
    const without = {
      id: uuidv7(),
      at: at + 1,
      offsetMin: 840,
      kind: "answer",
      ref: "d01-06",
      data: { mode: "tiles", result: "ok", rating: 3, ms: 3100 },
    };
    const sound = {
      id: uuidv7(),
      at: at + 2,
      offsetMin: 0,
      kind: "sound",
      ref: "s:length",
      data: { isCorrect: true },
    };
    const posted = [withAnswer, without, sound, lesson({ at: at + 3, offsetMin: -720 })];
    expect((await post(cookie, { events: posted })).status).toBe(200);

    const body = getEventsResponseSchema.parse(await (await get(cookie)).json());
    expect(body.events).toEqual(posted);
  });
});

describe("POST /api/events", () => {
  beforeEach(async () => {
    await resetDatabase();
    // An empty app_settings means invite mode, which refuses these test users.
    await setSignupMode("public");
  });

  it("answers 401 without a session", async () => {
    const res = await post(undefined, { events: [lesson()] });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(await db.$count(event)).toBe(0);
  });

  it("answers 400 to a payload that does not parse", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const cases: unknown[] = [
      "not json",
      {},
      { events: [] },
      { events: [{ ...lesson(), extra: 1 }] },
      { events: [lesson({ id: "nope" })] },
      { events: Array.from({ length: 201 }, () => lesson()) },
      { events: [lesson({ offsetMin: undefined })] },
      { events: [lesson({ offsetMin: 841 })] },
      { events: [lesson({ offsetMin: -721 })] },
    ];
    for (const body of cases) {
      const res = await post(cookie, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
    }
    expect(await db.$count(event)).toBe(0);
  });

  it("answers 400 when an event is more than 5 minutes in the future", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, {
      events: [lesson(), lesson({ at: Date.now() + 6 * 60_000 })],
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await db.$count(event)).toBe(0);
  });

  it("accepts an event a minute ahead of the server clock", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const res = await post(cookie, { events: [lesson({ at: Date.now() + 60_000 })] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: 1 });
  });

  it("stores the batch for the session user with at and offsetMin as sent", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    await userWithCookie("u2", "u2@example.com");
    const at = Date.now() - 10_000;
    const a = lesson({ at, offsetMin: -300 });
    const b = lesson({ at: at + 1, offsetMin: 840 });
    const res = await post(cookie, { events: [a, b] });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: 2 });
    const rows = await db.select().from(event).orderBy(asc(event.at));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      id: a.id,
      userId: "u1",
      at: new Date(at),
      offsetMin: -300,
      kind: "lesson",
      ref: "u01-l1",
      data: {},
    });
    expect(rows[1]).toMatchObject({ id: b.id, userId: "u1", offsetMin: 840 });
  });

  it("inserts a batch sent twice only once", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const batch = { events: [lesson(), lesson()] };

    expect(await (await post(cookie, batch)).json()).toEqual({ inserted: 2 });
    expect(await (await post(cookie, batch)).json()).toEqual({ inserted: 0 });
    expect(await db.$count(event)).toBe(2);
  });

  it("counts only the new events when a batch overlaps a stored one", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const old = lesson();
    await post(cookie, { events: [old] });
    const res = await post(cookie, { events: [old, lesson()] });
    expect(await res.json()).toEqual({ inserted: 1 });
    expect(await db.select().from(event).where(eq(event.userId, "u1"))).toHaveLength(2);
  });

  it("does not let another user overwrite or claim a stored event id", async () => {
    const one = await userWithCookie("u1", "u1@example.com");
    const two = await userWithCookie("u2", "u2@example.com");
    const ev = lesson();
    await post(one.cookie, { events: [ev] });
    const res = await post(two.cookie, { events: [{ ...ev, offsetMin: 0 }] });
    expect(await res.json()).toEqual({ inserted: 0 });
    const rows = await db.select().from(event);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: "u1", offsetMin: 180 });
  });

  describe("keepalive flush sent as text/plain", () => {
    const textPlain = "text/plain;charset=UTF-8";

    it("stores the batch with offsetMin as sent", async () => {
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      const ev = lesson({ offsetMin: -300 });
      const res = await post(cookie, { events: [ev] }, textPlain);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ inserted: 1 });
      const rows = await db.select().from(event);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: ev.id, userId: "u1", offsetMin: -300 });
    });

    it("stores the batch when the request has no content-type", async () => {
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      const res = await post(cookie, { events: [lesson()] }, null);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ inserted: 1 });
    });

    it("answers 400 to a body that is not JSON", async () => {
      const { cookie } = await userWithCookie("u1", "u1@example.com");
      const res = await post(cookie, "not json", textPlain);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
      expect(await db.$count(event)).toBe(0);
    });

    it("answers 401 without a session", async () => {
      const res = await post(undefined, { events: [lesson()] }, textPlain);
      expect(res.status).toBe(401);
      expect(await db.$count(event)).toBe(0);
    });
  });
});
