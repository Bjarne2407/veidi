import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { addressKeys } from "@/server/auth/rate-limit";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import {
  account,
  event,
  rateLimit,
  report,
  session,
  user,
  userSettings,
  verification,
} from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { DELETE } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const SESSION_COOKIE = "__Secure-better-auth.session_token";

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
        "cf-connecting-ip": `10.0.2.${requestCount}`,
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

// The 60 s wait between two codes for one address is over. The rule itself is
// covered in rate-limit.int.test.ts.
async function endSendWait(email: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(email)).minute));
}

async function signInWithEmail(email: string) {
  await endSendWait(email);
  vi.mocked(sendMail).mockClear();
  expect((await post("email-otp/send-verification-otp", { email, type: "sign-in" })).status).toBe(
    200,
  );
  const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
  const otp = /\b(\d{6})\b/.exec(text)?.[1] ?? "";
  return signedIn(await post("sign-in/email-otp", { email, otp }));
}

// Events, settings and a report as the app would write them. Email OTP and
// guest sign-in create no account row, so one is added to prove that cascade too.
async function seed(userId: string): Promise<void> {
  await db.insert(event).values(
    Array.from({ length: 3 }, (_, i) => ({
      id: crypto.randomUUID(),
      userId,
      at: new Date(Date.UTC(2026, 8, 1, 12, i)),
      offsetMin: 180,
      kind: "time" as const,
      ref: "session",
      data: { ms: 60_000 },
    })),
  );
  await db.insert(userSettings).values({ userId, retention: 0.9, minutes: 10 });
  await db.insert(report).values({
    userId,
    itemId: null,
    category: "bug",
    note: "button is stuck",
    context: { path: "/learn", appVersion: "test" },
  });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: userId,
    providerId: "credential",
    userId,
    updatedAt: new Date(),
  });
}

async function rowsOf(userId: string) {
  const n = async (rows: Promise<{ n: number }[]>) => (await rows)[0]?.n ?? -1;
  return {
    user: await n(db.select({ n: count() }).from(user).where(eq(user.id, userId))),
    session: await n(db.select({ n: count() }).from(session).where(eq(session.userId, userId))),
    account: await n(db.select({ n: count() }).from(account).where(eq(account.userId, userId))),
    event: await n(db.select({ n: count() }).from(event).where(eq(event.userId, userId))),
    userSettings: await n(
      db.select({ n: count() }).from(userSettings).where(eq(userSettings.userId, userId)),
    ),
    report: await n(db.select({ n: count() }).from(report).where(eq(report.userId, userId))),
  };
}

async function requestCode(email: string) {
  await endSendWait(email);
  return post("email-otp/send-verification-otp", { email, type: "sign-in" });
}

// A send counter's key is a hash of the address: the three keys of each address, sorted.
async function counterKeys(emails: readonly string[]): Promise<string[]> {
  const keys = await Promise.all(
    emails.map(async (email) => Object.values(await addressKeys(email))),
  );
  return keys.flat().sort();
}

// The addresses the leftovers case asks codes for.
const ADDRESSES = [
  "anna@example.com",
  "xanna@example.com",
  "anna@example.com.ee",
  "other@example.com",
];

// The two tables that hold rows about an email without a foreign key to the user:
// the send counters of every address that contains it, and the pending codes naming it.
async function rowsNaming(email: string) {
  const limits = await db.select({ key: rateLimit.key }).from(rateLimit);
  const codes = await db.select({ identifier: verification.identifier }).from(verification);
  const about = await counterKeys(ADDRESSES.filter((address) => address.includes(email)));
  return {
    rateLimit: limits
      .map((row) => row.key)
      .filter((key) => about.includes(key))
      .sort(),
    verification: codes
      .map((row) => row.identifier)
      .filter((id) => id.includes(email))
      .sort(),
  };
}

const NONE = { user: 0, session: 0, account: 0, event: 0, userSettings: 0, report: 0 };

function deleteAccount(cookie?: string) {
  return DELETE(
    new Request(`${ORIGIN}/api/account`, {
      method: "DELETE",
      headers: cookie ? { cookie } : {},
    }),
  );
}

describe("DELETE /api/account", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("answers 401 without a session and deletes nothing", async () => {
    const other = await signInWithEmail("other@example.com");
    await seed(other.id);
    const before = await rowsOf(other.id);

    const res = await deleteAccount();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(await rowsOf(other.id)).toEqual(before);
  });

  it.each([
    ["an email account", () => signInWithEmail("learner@example.com")],
    ["a guest", signInGuest],
  ])("deletes every row of %s and leaves another user's alone", async (_, signIn) => {
    const me = await signIn();
    const other = await signInWithEmail("other@example.com");
    await seed(me.id);
    await seed(other.id);

    const mine = await rowsOf(me.id);
    for (const [table, n] of Object.entries(mine)) {
      expect(n, table).toBeGreaterThan(0);
    }
    const others = await rowsOf(other.id);

    const res = await deleteAccount(me.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ isDeleted: true });

    expect(await rowsOf(me.id)).toEqual(NONE);
    expect(await rowsOf(other.id)).toEqual(others);
  });

  it("removes the send counter and a pending code of the email, and no other address's", async () => {
    const me = await signInWithEmail("anna@example.com");
    // Addresses that contain or share parts of the deleted one.
    const others = ["xanna@example.com", "anna@example.com.ee", "other@example.com"];
    for (const email of ["anna@example.com", ...others]) {
      expect((await requestCode(email)).status).toBe(200);
    }
    expect(await rowsNaming("anna@example.com")).toEqual({
      rateLimit: await counterKeys([
        "anna@example.com",
        "anna@example.com.ee",
        "xanna@example.com",
      ]),
      verification: [
        "sign-in-otp-anna@example.com",
        "sign-in-otp-anna@example.com.ee",
        "sign-in-otp-xanna@example.com",
      ],
    });

    const res = await deleteAccount(me.cookie);
    expect(res.status).toBe(200);

    expect(await rowsNaming("anna@example.com")).toEqual({
      rateLimit: await counterKeys(["anna@example.com.ee", "xanna@example.com"]),
      verification: ["sign-in-otp-anna@example.com.ee", "sign-in-otp-xanna@example.com"],
    });
    expect(await rowsNaming("other@example.com")).toEqual({
      rateLimit: await counterKeys(["other@example.com"]),
      verification: ["sign-in-otp-other@example.com"],
    });
  });

  it("expires the session cookies and the old cookie no longer works", async () => {
    const me = await signInGuest();

    const res = await deleteAccount(me.cookie);
    expect(res.status).toBe(200);

    const setCookies = res.headers.getSetCookie();
    for (const name of [
      SESSION_COOKIE,
      "__Secure-better-auth.session_data",
      "__Secure-better-auth.dont_remember",
    ]) {
      const cookie = setCookies.find((c) => c.startsWith(`${name}=;`));
      expect(cookie, name).toBeDefined();
      expect(cookie).toMatch(/;\s*Max-Age=0/i);
      expect(cookie).toMatch(/;\s*Path=\//i);
      expect(cookie).toMatch(/;\s*Secure/i);
      expect(cookie).toMatch(/;\s*HttpOnly/i);
      expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    }

    const again = await deleteAccount(me.cookie);
    expect(again.status).toBe(401);
  });
});
