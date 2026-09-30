import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { exportResponseSchema } from "@/contracts/api";
import { type ProgressEvent, RATING } from "@/contracts/events";
import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event, invite, report, session, user, userSettings } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { GET } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const SESSION_COOKIE = "__Secure-better-auth.session_token";
const EMAIL = "learner@example.com";

// Each request gets its own IP so Better Auth's per-IP limits stay out of the way.
let requestCount = 0;

function post(path: string, body: unknown) {
  requestCount += 1;
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `10.0.3.${requestCount}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function signedIn(res: Response): Promise<{ id: string; cookie: string }> {
  expect(res.status).toBe(200);
  const cookie =
    res.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
      ?.split(";")[0] ?? "";
  expect(cookie).not.toBe("");
  const body = (await res.json()) as { user: { id: string } };
  return { id: body.user.id, cookie };
}

function signInGuest() {
  return post("sign-in/anonymous", {}).then(signedIn);
}

async function signInWithEmail(email: string) {
  vi.mocked(sendMail).mockClear();
  expect((await post("email-otp/send-verification-otp", { email, type: "sign-in" })).status).toBe(
    200,
  );
  const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
  const otp = /\b(\d{6})\b/.exec(text)?.[1] ?? "";
  return signedIn(await post("sign-in/email-otp", { email, otp }));
}

const T0 = Date.UTC(2026, 8, 1, 12, 0);

// One valid event of every kind, inserted out of time order. The lesson and
// the time event share an instant, so the id breaks the tie.
function eventsOfEveryKind(): ProgressEvent[] {
  const [first, second] = [uuidv7(), uuidv7()].sort();
  return [
    {
      id: uuidv7(),
      at: T0 + 4000,
      offsetMin: 180,
      kind: "answer",
      ref: "u01-2-03",
      data: { mode: "produce", result: "almost", rating: RATING.hard, ms: 5400, answer: "Tere" },
    },
    {
      id: uuidv7(),
      at: T0 + 3000,
      offsetMin: 120,
      kind: "sound",
      ref: "s:length",
      data: { isCorrect: false },
    },
    {
      id: uuidv7(),
      at: T0 + 2000,
      offsetMin: -300,
      kind: "dialogue",
      ref: "u01-dialogue",
      data: { score: 2, of: 3 },
    },
    {
      id: second ?? "",
      at: T0,
      offsetMin: 180,
      kind: "time",
      ref: "session",
      data: { ms: 600_000 },
    },
    { id: first ?? "", at: T0, offsetMin: 180, kind: "lesson", ref: "u01-1", data: {} },
  ];
}

async function insert(userId: string, events: ProgressEvent[]): Promise<void> {
  await db.insert(event).values(events.map((e) => ({ ...e, userId, at: new Date(e.at) })));
}

const SECRET_TOKEN = "seeded-session-token-must-not-leak";
const SECRET_IP = "203.0.113.77";
const SECRET_UA = "SeededAgent/1.0 must-not-leak";

// A second session on another device, older than the one the sign-in just created.
async function seedSecondSession(userId: string): Promise<void> {
  await db.insert(session).values({
    id: crypto.randomUUID(),
    userId,
    token: SECRET_TOKEN,
    ipAddress: SECRET_IP,
    userAgent: SECRET_UA,
    createdAt: new Date(T0),
    updatedAt: new Date(T0 + 60_000),
    expiresAt: new Date(T0 + 7 * 24 * 60 * 60 * 1000),
  });
}

function exportFor(cookie?: string) {
  return GET(new Request(`${ORIGIN}/api/export`, { headers: cookie ? { cookie } : {} }));
}

describe("GET /api/export", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("answers 401 without a session", async () => {
    const res = await exportFor();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("returns the user's profile, settings and own events as a download", async () => {
    const me = await signInWithEmail(EMAIL);
    const other = await signInWithEmail("other@example.com");
    const mine = eventsOfEveryKind();
    const theirs = eventsOfEveryKind();
    await insert(me.id, mine);
    await insert(other.id, theirs);
    await db.insert(userSettings).values([
      { userId: me.id, retention: 0.85, minutes: 15 },
      { userId: other.id, retention: 0.95, minutes: 5 },
    ]);

    const res = await exportFor(me.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = exportResponseSchema.parse(await res.json());
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="veidi-export-${body.exportedAt.slice(0, 10)}.json"`,
    );

    expect(body.user).toMatchObject({ id: me.id, email: EMAIL, isGuest: false });
    expect(body.settings).toEqual({ minutes: 15, retention: 0.85 });

    const theirIds = new Set(theirs.map((e) => e.id));
    expect(body.events.filter((e) => theirIds.has(e.id))).toEqual([]);
    // Ordered by (at, id), every column as the client wrote it.
    const expected = [...mine].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    expect(expected.map((e) => e.kind)).toEqual(["lesson", "time", "dialogue", "sound", "answer"]);
    expect(body.events).toEqual(expected);
  });

  it("exports a guest with no email and isGuest true", async () => {
    const guest = await signInGuest();
    await insert(guest.id, eventsOfEveryKind());
    await db.insert(userSettings).values({ userId: guest.id, retention: 0.9, minutes: null });

    const body = exportResponseSchema.parse(await (await exportFor(guest.cookie)).json());
    expect(body.user).toMatchObject({ id: guest.id, email: null, isGuest: true });
    expect(body.settings).toEqual({ minutes: null, retention: 0.9 });
    expect(body.events).toHaveLength(5);
    expect(body.invite).toBeNull();
    expect(body.reports).toEqual([]);
    // The guest's own session, and nothing else.
    expect(body.sessions).toHaveLength(1);
  });

  it("exports the invite, reports and sessions of a saved account, never a session secret", async () => {
    const me = await signInWithEmail(EMAIL);
    const other = await signInWithEmail("other@example.com");
    await db.insert(invite).values({ code: "friends-2026", label: "Friends" });
    await db.update(user).set({ inviteCode: "friends-2026" }).where(eq(user.id, me.id));
    await seedSecondSession(me.id);
    const [newer, older] = [crypto.randomUUID(), crypto.randomUUID()];
    await db.insert(report).values([
      {
        id: newer,
        userId: me.id,
        itemId: "u01-2-03",
        category: "estonian",
        note: "wrong vowel length",
        context: {
          itemId: "u01-2-03",
          mode: "produce",
          answer: "Tere",
          path: "/learn",
          appVersion: "1",
        },
        createdAt: new Date(T0 + 5000),
        resolvedAt: new Date(T0 + 9000),
      },
      {
        id: older,
        userId: me.id,
        itemId: null,
        category: "bug",
        note: "",
        context: { path: "/settings", appVersion: "1" },
        createdAt: new Date(T0),
      },
      {
        userId: other.id,
        itemId: null,
        category: "other",
        note: "not mine",
        context: { path: "/", appVersion: "1" },
      },
    ]);

    const res = await exportFor(me.cookie);
    expect(res.status).toBe(200);
    const text = await res.text();
    for (const secret of [SECRET_TOKEN, SECRET_IP, SECRET_UA, me.cookie.split("=")[1] ?? ""]) {
      expect(text).not.toContain(secret);
    }
    const body = exportResponseSchema.parse(JSON.parse(text));

    expect(body.invite).toEqual({ code: "friends-2026", label: "Friends" });
    // Oldest first.
    expect(body.reports).toEqual([
      {
        id: older,
        itemId: null,
        category: "bug",
        note: "",
        context: { path: "/settings", appVersion: "1" },
        createdAt: new Date(T0).toISOString(),
        resolvedAt: null,
      },
      {
        id: newer,
        itemId: "u01-2-03",
        category: "estonian",
        note: "wrong vowel length",
        context: {
          itemId: "u01-2-03",
          mode: "produce",
          answer: "Tere",
          path: "/learn",
          appVersion: "1",
        },
        createdAt: new Date(T0 + 5000).toISOString(),
        resolvedAt: new Date(T0 + 9000).toISOString(),
      },
    ]);
    expect(body.sessions).toHaveLength(2);
    expect(body.sessions[0]).toEqual({
      createdAt: new Date(T0).toISOString(),
      lastUsedAt: new Date(T0 + 60_000).toISOString(),
      expiresAt: new Date(T0 + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
  });

  it("exports null settings, no invite and no events or reports for a new user", async () => {
    const me = await signInWithEmail(EMAIL);
    const other = await signInWithEmail("other@example.com");
    await insert(other.id, eventsOfEveryKind());

    await db.insert(invite).values({ code: "theirs", label: "Not mine" });
    await db.update(user).set({ inviteCode: "theirs" }).where(eq(user.id, other.id));
    await seedSecondSession(other.id);

    const body = exportResponseSchema.parse(await (await exportFor(me.cookie)).json());
    expect(body.settings).toBeNull();
    expect(body.events).toEqual([]);
    expect(body.invite).toBeNull();
    expect(body.reports).toEqual([]);
    expect(body.sessions).toHaveLength(1);
  });
});
