import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSignupMode, INVITE_COOKIE } from "@/server/access";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { invite, rateLimit, user } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { gateUserCreate, SIGNUP_CLOSED } from "./invite-gate";
import { addressKeys } from "./rate-limit";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";

// A fresh IP per request keeps the sign-in rate limits out of these tests.
let requestCount = 0;

function post(path: string, body: unknown, cookies: string[] = []) {
  requestCount += 1;
  const headers: Record<string, string> = {
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": `10.1.0.${requestCount}`,
  };
  if (cookies.length > 0) headers.cookie = cookies.join("; ");
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

const inviteCookie = (code: string) => `${INVITE_COOKIE}=${code}`;

function signInAsGuest(cookies: string[] = []) {
  return post("sign-in/anonymous", {}, cookies);
}

// The 60 s wait between two codes for one address is over. The rule itself is
// covered in rate-limit.int.test.ts.
async function endSendWait(email: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(email)).minute));
}

// The code is requested in public mode: while invite-only it is mailed only
// where the sign-in can succeed (send-gate.int.test.ts), and these cases are
// about what the sign-in does with a code that is there.
async function emailCode(email: string): Promise<string> {
  await endSendWait(email);
  vi.mocked(sendMail).mockClear();
  const mode = await getSignupMode(db);
  await setSignupMode("public");
  const res = await post("email-otp/send-verification-otp", { email, type: "sign-in" });
  await setSignupMode(mode);
  expect(res.status).toBe(200);
  const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
  const code = /\b(\d{6})\b/.exec(text)?.[1] ?? "";
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

async function signInWithEmail(cookies: string[] = [], email = EMAIL) {
  return post("sign-in/email-otp", { email, otp: await emailCode(email) }, cookies);
}

function sessionCookie(res: Response): string {
  const found = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="));
  expect(found).toBeDefined();
  return (found ?? "").split(";")[0] ?? "";
}

async function addInvite(
  code: string,
  opts: { maxUses?: number; uses?: number; revoked?: boolean } = {},
) {
  await db.insert(invite).values({
    code,
    label: "test",
    maxUses: opts.maxUses ?? 1,
    uses: opts.uses ?? 0,
    revokedAt: opts.revoked ? new Date() : null,
  });
}

async function usesOf(code: string): Promise<number | undefined> {
  const [row] = await db.select({ uses: invite.uses }).from(invite).where(eq(invite.code, code));
  return row?.uses;
}

async function expectClosed(res: Response) {
  expect(res.status).toBe(403);
  expect(((await res.json()) as { code: string }).code).toBe(SIGNUP_CLOSED);
}

describe("invite gate", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("invite");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("guest sign-in", () => {
    it("rejects a guest without an invite cookie and creates no user", async () => {
      await expectClosed(await signInAsGuest());
      expect(await db.select().from(user)).toHaveLength(0);
    });

    it("admits a guest with a valid cookie, stores the code and counts the use", async () => {
      await addInvite("abc");
      const res = await signInAsGuest([inviteCookie("abc")]);
      expect(res.status).toBe(200);
      const users = await db.select().from(user);
      expect(users).toHaveLength(1);
      expect(users[0]?.inviteCode).toBe("abc");
      expect(await usesOf("abc")).toBe(1);
    });

    it.each([
      ["used-up", () => addInvite("abc", { maxUses: 1, uses: 1 }), 1],
      ["revoked", () => addInvite("abc", { revoked: true }), 0],
      ["unknown", () => Promise.resolve(), undefined],
    ])("rejects a %s invite cookie", async (_name, setup, usesAfter) => {
      await setup();
      await expectClosed(await signInAsGuest([inviteCookie("abc")]));
      expect(await db.select().from(user)).toHaveLength(0);
      expect(await usesOf("abc")).toBe(usesAfter);
    });

    it("rejects the second sign-up on a single-use invite", async () => {
      await addInvite("abc");
      expect((await signInAsGuest([inviteCookie("abc")])).status).toBe(200);
      await expectClosed(await signInAsGuest([inviteCookie("abc")]));
      expect(await db.select().from(user)).toHaveLength(1);
      expect(await usesOf("abc")).toBe(1);
    });
  });

  describe("when the user insert fails", () => {
    it("leaves the invite unused so a retry with the same cookie succeeds", async () => {
      await addInvite("abc");
      const realInsert = db.insert.bind(db) as (table: unknown) => unknown;
      vi.spyOn(db, "insert").mockImplementation(((table: unknown) => {
        if (table === user) throw new Error("connection lost");
        return realInsert(table);
      }) as unknown as typeof db.insert);

      const failed = await signInAsGuest([inviteCookie("abc")]);
      expect(failed.status).toBe(500);
      expect(failed.headers.getSetCookie()).toEqual([]);
      expect(await usesOf("abc")).toBe(0);
      expect(await db.select().from(user)).toHaveLength(0);

      vi.restoreAllMocks();
      const retry = await signInAsGuest([inviteCookie("abc")]);
      expect(retry.status).toBe(200);
      expect(await db.select().from(user)).toHaveLength(1);
      expect(await usesOf("abc")).toBe(1);
    });
  });

  it("lets exactly one of two parallel guest sign-ups win a single-use invite", async () => {
    await addInvite("abc");
    const [a, b] = await Promise.all([
      signInAsGuest([inviteCookie("abc")]),
      signInAsGuest([inviteCookie("abc")]),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 403]);
    await expectClosed(a.status === 403 ? a : b);
    expect(await db.select().from(user)).toHaveLength(1);
    expect(await usesOf("abc")).toBe(1);
  });

  it("expires the invite cookie on the sign-up response", async () => {
    await addInvite("abc");
    const res = await signInAsGuest([inviteCookie("abc")]);
    expect(res.status).toBe(200);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${INVITE_COOKIE}=;`));
    expect(cookie).toBeDefined();
    expect(INVITE_COOKIE).toBe("__Host-veidi_invite");
    // A __Host- cookie is only deleted by a Set-Cookie with these attributes.
    const attributes = (cookie ?? "").split("; ");
    expect(attributes).toContain("Max-Age=0");
    expect(attributes).toContain("Secure");
    expect(attributes).toContain("Path=/");
    expect(cookie).not.toMatch(/domain/i);
  });

  it("fails closed in invite mode when there is no request context", async () => {
    await expect(gateUserCreate(null)).rejects.toMatchObject({
      body: { code: SIGNUP_CLOSED },
    });
  });

  describe("email sign-up", () => {
    it("rejects a new address without an invite cookie and creates no user", async () => {
      await expectClosed(await signInWithEmail());
      expect(await db.select().from(user)).toHaveLength(0);
    });

    it("admits a new address with a valid cookie, stores the code and counts the use", async () => {
      await addInvite("abc");
      const res = await signInWithEmail([inviteCookie("abc")]);
      expect(res.status).toBe(200);
      const users = await db.select().from(user);
      expect(users).toHaveLength(1);
      expect(users[0]?.email).toBe(EMAIL);
      expect(users[0]?.inviteCode).toBe("abc");
      expect(await usesOf("abc")).toBe(1);
      const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${INVITE_COOKIE}=;`));
      const attributes = (cookie ?? "").split("; ");
      expect(attributes).toContain("Max-Age=0");
      expect(attributes).toContain("Secure");
      expect(attributes).toContain("Path=/");
      expect(cookie).not.toMatch(/domain/i);
    });

    it("lets exactly one of two parallel addresses win a single-use invite", async () => {
      await addInvite("abc");
      const codeA = await emailCode("a@example.com");
      const codeB = await emailCode("b@example.com");
      const [a, b] = await Promise.all([
        post("sign-in/email-otp", { email: "a@example.com", otp: codeA }, [inviteCookie("abc")]),
        post("sign-in/email-otp", { email: "b@example.com", otp: codeB }, [inviteCookie("abc")]),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 403]);
      await expectClosed(a.status === 403 ? a : b);
      expect(await db.select().from(user)).toHaveLength(1);
      expect(await usesOf("abc")).toBe(1);
    });

    it("rejects a used-up invite cookie", async () => {
      await addInvite("abc", { uses: 1 });
      await expectClosed(await signInWithEmail([inviteCookie("abc")]));
      expect(await db.select().from(user)).toHaveLength(0);
      expect(await usesOf("abc")).toBe(1);
    });

    it("lets an existing user log in without a cookie and consumes nothing", async () => {
      await addInvite("abc");
      expect((await signInWithEmail([inviteCookie("abc")])).status).toBe(200);
      const res = await signInWithEmail();
      expect(res.status).toBe(200);
      expect(await db.select().from(user)).toHaveLength(1);
      expect(await usesOf("abc")).toBe(1);
    });
  });

  it("lets an admitted guest save with an email code without a cookie and copies the invite code", async () => {
    await addInvite("abc");
    const guest = await signInAsGuest([inviteCookie("abc")]);
    expect(guest.status).toBe(200);

    const res = await signInWithEmail([sessionCookie(guest)]);
    expect(res.status).toBe(200);
    const emailUser = (await db.select().from(user)).find((u) => u.email === EMAIL);
    expect(emailUser?.inviteCode).toBe("abc");
    expect(await usesOf("abc")).toBe(1);
  });

  it("gives a guest created in public mode no invite code when it saves after the mode flips", async () => {
    await setSignupMode("public");
    const guest = await signInAsGuest();
    expect(guest.status).toBe(200);
    await setSignupMode("invite");

    const res = await signInWithEmail([sessionCookie(guest)]);
    expect(res.status).toBe(200);
    const users = await db.select().from(user);
    expect(users).toHaveLength(1);
    expect(users[0]?.email).toBe(EMAIL);
    expect(users[0]?.inviteCode).toBeNull();
  });

  it("stops the guest pass once the guest has saved", async () => {
    await addInvite("abc");
    const guest = await signInAsGuest([inviteCookie("abc")]);
    const guestCookie = sessionCookie(guest);
    expect((await signInWithEmail([guestCookie])).status).toBe(200);

    await expectClosed(await signInWithEmail([guestCookie], "second@example.com"));
    const users = await db.select().from(user);
    expect(users.map((u) => u.email)).toEqual([EMAIL]);
    expect(await usesOf("abc")).toBe(1);
  });

  it("does not let a saved account create another address without a cookie", async () => {
    await addInvite("abc");
    const saved = await signInWithEmail([inviteCookie("abc")]);
    expect(saved.status).toBe(200);

    await expectClosed(await signInWithEmail([sessionCookie(saved)], "second@example.com"));
    expect(await db.select().from(user)).toHaveLength(1);
  });

  it("switches between modes with one app_settings row, on the next request", async () => {
    await setSignupMode("public");
    expect((await signInAsGuest()).status).toBe(200);
    expect(await db.select().from(user)).toHaveLength(1);

    await setSignupMode("invite");
    await expectClosed(await signInAsGuest());
    expect(await db.select().from(user)).toHaveLength(1);

    await setSignupMode("public");
    expect((await signInAsGuest()).status).toBe(200);
    expect(await db.select().from(user)).toHaveLength(2);
  });
});
