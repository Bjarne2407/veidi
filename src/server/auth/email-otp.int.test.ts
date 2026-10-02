import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { user, verification } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";

// Each request gets its own IP so the default sign-in limit (3 per 10 s per IP)
// does not hide the attempt limit these tests are about.
let requestCount = 0;

function post(path: string, body: unknown) {
  requestCount += 1;
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `10.0.0.${requestCount}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function requestCode(): Promise<string> {
  const res = await post("email-otp/send-verification-otp", { email: EMAIL, type: "sign-in" });
  expect(res.status).toBe(200);
  await flushBackground();
  const calls = vi.mocked(sendMail).mock.calls;
  expect(calls).toHaveLength(1);
  const mail = calls[0]?.[0];
  expect(mail?.to).toBe(EMAIL);
  expect(mail?.text).toContain("10 minutes");
  const code = /\b(\d{6})\b/.exec(mail?.text ?? "")?.[1] ?? "";
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

function signIn(otp: string) {
  return post("sign-in/email-otp", { email: EMAIL, otp });
}

describe("email OTP", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("signs in with the emailed code and verifies the user", async () => {
    const code = await requestCode();
    const res = await signIn(code);
    expect(res.status).toBe(200);
    expect(
      res.headers.getSetCookie().some((c) => c.startsWith("__Secure-better-auth.session_token=")),
    ).toBe(true);

    const users = await db.select().from(user);
    expect(users).toHaveLength(1);
    expect(users[0]?.email).toBe(EMAIL);
    expect(users[0]?.emailVerified).toBe(true);
  });

  it("rejects an expired code and creates no user", async () => {
    const code = await requestCode();
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verification.identifier, `sign-in-otp-${EMAIL}`));

    const res = await signIn(code);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code: string }).code).toBe("OTP_EXPIRED");
    expect(await db.select().from(user)).toHaveLength(0);
  });

  it("burns the code after three wrong attempts", async () => {
    const code = await requestCode();
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 3; i++) {
      const res = await signIn(wrong);
      expect(res.status).toBe(400);
      expect(((await res.json()) as { code: string }).code).toBe("INVALID_OTP");
    }
    const fourth = await signIn(code);
    expect(fourth.status).toBe(403);
    expect(((await fourth.json()) as { code: string }).code).toBe("TOO_MANY_ATTEMPTS");
    expect(await db.select().from(user)).toHaveLength(0);
  });

  it("expires the code about ten minutes out", async () => {
    await requestCode();
    const rows = await db.select().from(verification);
    expect(rows).toHaveLength(1);
    const ms = (rows[0]?.expiresAt.getTime() ?? 0) - Date.now();
    expect(ms).toBeGreaterThan(9 * 60_000);
    expect(ms).toBeLessThanOrEqual(10 * 60_000);
  });

  describe("while invite-only", () => {
    const UNKNOWN = "stranger@example.com";

    async function requestFor(email: string) {
      const res = await post("email-otp/send-verification-otp", { email, type: "sign-in" });
      await flushBackground();
      return { status: res.status, body: await res.text() };
    }

    // A code that was mailed while sign-up was public. While invite-only an
    // unknown address is mailed none (send-gate.int.test.ts).
    async function requestWhilePublic(email: string) {
      await setSignupMode("public");
      await requestFor(email);
      await setSignupMode("invite");
    }

    function codeMailedTo(email: string): string {
      const mail = vi
        .mocked(sendMail)
        .mock.calls.map((c) => c[0])
        .find((m) => m.to === email);
      return /\b(\d{6})\b/.exec(mail?.text ?? "")?.[1] ?? "";
    }

    beforeEach(async () => {
      await db.insert(user).values({
        id: "known-user",
        name: "Known",
        email: EMAIL,
        emailVerified: true,
      });
      await setSignupMode("invite");
    });

    it("answers a code request the same for a known and an unknown email and mails only the known one", async () => {
      const known = await requestFor(EMAIL);
      const unknown = await requestFor(UNKNOWN);
      expect(known.status).toBe(200);
      expect(unknown).toEqual(known);
      const recipients = vi.mocked(sendMail).mock.calls.map((c) => c[0].to);
      expect(recipients).toEqual([EMAIL]);
    });

    it("refuses a correct code for an unknown email with 403 signup_closed and creates no user", async () => {
      await requestWhilePublic(UNKNOWN);
      const code = codeMailedTo(UNKNOWN);
      expect(code).toMatch(/^\d{6}$/);
      const res = await post("sign-in/email-otp", { email: UNKNOWN, otp: code });
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code: string }).code).toBe("signup_closed");
      const users = await db.select().from(user);
      expect(users.map((u) => u.email)).toEqual([EMAIL]);
    });

    it("answers a wrong code for an unknown email with 400 INVALID_OTP, not signup_closed", async () => {
      await requestWhilePublic(UNKNOWN);
      const code = codeMailedTo(UNKNOWN);
      expect(code).toMatch(/^\d{6}$/);
      const wrong = code === "000000" ? "111111" : "000000";
      const res = await post("sign-in/email-otp", { email: UNKNOWN, otp: wrong });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { code: string }).code).toBe("INVALID_OTP");
      const users = await db.select().from(user);
      expect(users.map((u) => u.email)).toEqual([EMAIL]);
    });
  });
});
