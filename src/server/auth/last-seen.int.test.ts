import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit, session, user } from "@/server/db/schema";
import type * as Mail from "@/server/mail";
import { sendMail } from "@/server/mail";
import { runRetention } from "@/server/retention";
import { resetDatabase } from "@/test/db";

import { addressKeys } from "./rate-limit";
import { setSignupMode } from "./test-helpers";

// Only the sending is faked: the retention job builds its mail from the real template.
vi.mock("@/server/mail", async (importOriginal) => {
  const actual = await importOriginal<typeof Mail>();
  return { ...actual, sendMail: vi.fn().mockResolvedValue(undefined) };
});

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";
const DAY_MS = 24 * 60 * 60 * 1000;

// Each request gets its own IP, so the per-IP limits stay out of the way.
let requestCount = 0;

function call(method: "GET" | "POST", path: string, body?: unknown, cookie = "") {
  requestCount += 1;
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method,
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `10.0.1.${requestCount}`,
        cookie,
      },
      body: body === undefined ? null : JSON.stringify(body),
    }),
  );
}

// The session cookie of a sign-in response, as a request sends it back.
function sessionCookie(res: Response): string {
  expect(res.status).toBe(200);
  const found = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="));
  expect(found).toBeDefined();
  return found?.split(";")[0] ?? "";
}

// The 60 s wait between two codes for one address is over. The rule itself is
// covered in rate-limit.int.test.ts.
async function endSendWait(email: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(email)).minute));
}

async function signInByMail(): Promise<string> {
  await endSendWait(EMAIL);
  const sent = await call("POST", "email-otp/send-verification-otp", {
    email: EMAIL,
    type: "sign-in",
  });
  expect(sent.status).toBe(200);
  const text = vi.mocked(sendMail).mock.calls.at(-1)?.[0].text ?? "";
  const otp = /\b(\d{6})\b/.exec(text)?.[1] ?? "";
  return sessionCookie(await call("POST", "sign-in/email-otp", { email: EMAIL, otp }));
}

async function signOut(cookie: string): Promise<void> {
  const res = await call("POST", "sign-out", {}, cookie);
  expect(res.status).toBe(200);
  expect(await db.select().from(session)).toEqual([]);
}

async function onlyUser() {
  const rows = await db.select().from(user);
  expect(rows).toHaveLength(1);
  return rows[0];
}

describe("the last login on the user row (plan 25)", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("is stamped when a guest session is created", async () => {
    const started = Date.now();

    sessionCookie(await call("POST", "sign-in/anonymous", {}));

    const [created] = await db.select().from(session);
    const seen = (await onlyUser())?.lastSeenAt;
    expect(seen).toEqual(created?.createdAt);
    expect(seen?.getTime()).toBeGreaterThanOrEqual(started);
    expect(seen?.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("is stamped at an email sign-in and outlives the session row", async () => {
    const cookie = await signInByMail();
    const [created] = await db.select().from(session);
    expect(created).toBeDefined();
    expect((await onlyUser())?.lastSeenAt).toEqual(created?.createdAt);

    await signOut(cookie);

    expect((await onlyUser())?.lastSeenAt).toEqual(created?.createdAt);
  });

  it("moves on with every new session", async () => {
    await signOut(await signInByMail());
    const longAgo = new Date(Date.now() - 400 * DAY_MS);
    await db.update(user).set({ lastSeenAt: longAgo });

    await signInByMail();

    const [created] = await db.select().from(session);
    expect(created?.createdAt.getTime()).toBeGreaterThan(longAgo.getTime());
    expect((await onlyUser())?.lastSeenAt).toEqual(created?.createdAt);
  });

  it("is not handed to the client, and neither is the retention warning", async () => {
    const cookie = await signInByMail();
    await db.update(user).set({ retentionWarnedAt: new Date() });

    const res = await call("GET", "get-session", undefined, cookie);
    const body = (await res.json()) as { user: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(body.user).toMatchObject({ email: EMAIL });
    expect(body.user).not.toHaveProperty("lastSeenAt");
    expect(body.user).not.toHaveProperty("retentionWarnedAt");
  });

  // The review finding on PR #79: the warning mail says "just log in once", and
  // a login followed by a logout left no trace for the retention job.
  it("keeps a warned account that logged in and out again, and deletes the one that did not", async () => {
    const started = Date.now();
    await signOut(await signInByMail());
    // Both signed up long ago, were never seen since, and were warned 14 days ago.
    const stale = {
      createdAt: new Date(started - 800 * DAY_MS),
      retentionWarnedAt: new Date(started - 14 * DAY_MS),
      lastSeenAt: null,
    };
    await db.update(user).set(stale);
    await db
      .insert(user)
      .values({ id: "never-back", name: "never-back", email: "never-back@example.com", ...stale });

    await signOut(await signInByMail());
    const summary = await runRetention(db, new Date());

    expect(summary).toEqual({
      guestsDeleted: 0,
      accountsWarned: 0,
      warningsFailed: 0,
      accountsDeleted: 1,
      skipped: 0,
    });
    const left = await onlyUser();
    expect(left?.email).toBe(EMAIL);
    expect(left?.lastSeenAt?.getTime()).toBeGreaterThanOrEqual(started);
    // The two login codes, and no warning.
    expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([EMAIL, EMAIL]);
  });
});
