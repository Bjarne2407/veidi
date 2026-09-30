import { makeSignature } from "better-auth/crypto";
import { asc, eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { POST } from "./route";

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

describe("POST /api/events", () => {
  beforeEach(resetDatabase);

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
