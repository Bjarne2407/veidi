import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit, verification } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
// OTP endpoints that reset a password, change an email or verify one. Veidi has
// none of these, so they must stay closed whatever the allowlist looks like.
const CLOSED_OTP_PATHS = [
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
  "/email-otp/verify-email",
];

function post(path: string, body: unknown, ip: string) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": ip },
      body: JSON.stringify(body),
    }),
  );
}

describe("closed OTP paths", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("returns 404 and sends no mail on every closed path, even for an existing user", async () => {
    // Make the email belong to a real user.
    await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "sign-in" },
      "9.9.9.9",
    );
    const code = /\b\d{6}\b/.exec(JSON.stringify(vi.mocked(sendMail).mock.calls[0]?.[0]))?.[0];
    const signIn = await post(
      "/sign-in/email-otp",
      { email: "a@example.com", otp: code },
      "9.9.9.8",
    );
    expect(signIn.status).toBe(200);
    vi.mocked(sendMail).mockClear();

    for (const [i, path] of CLOSED_OTP_PATHS.entries()) {
      const body = {
        email: "a@example.com",
        otp: "123456",
        password: "password123",
        newEmail: "b@example.com",
      };
      const res = await post(path, body, `8.8.8.${i}`);
      expect(res.status, path).toBe(404);
    }
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("closes the code check that does not consume: 404 and the attempt count stays", async () => {
    await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "sign-in" },
      "9.9.9.9",
    );
    const stored = () =>
      db
        .select()
        .from(verification)
        .where(eq(verification.identifier, "sign-in-otp-a@example.com"));
    const before = await stored();
    expect(before[0]?.value).toMatch(/:0$/);

    const res = await post(
      "/email-otp/check-verification-otp",
      { email: "a@example.com", type: "sign-in", otp: "000000" },
      "6.6.6.1",
    );
    expect(res.status).toBe(404);
    expect(await stored()).toEqual(before);
  });

  it("rejects other send types identically for existing and missing users, uncounted", async () => {
    await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "sign-in" },
      "9.9.9.9",
    );
    vi.mocked(sendMail).mockClear();
    const before = await db.select().from(rateLimit);

    const existing = await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "forget-password" },
      "7.7.7.1",
    );
    const missing = await post(
      "/email-otp/send-verification-otp",
      { email: "nobody@example.com", type: "forget-password" },
      "7.7.7.2",
    );
    expect(existing.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
    const after = await db.select().from(rateLimit);
    expect(after.filter((r) => r.key.startsWith("email-otp:"))).toEqual(
      before.filter((r) => r.key.startsWith("email-otp:")),
    );
  });

  it("rejects email-verification sends like other types, uncounted, for existing and missing users", async () => {
    await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "sign-in" },
      "9.9.9.9",
    );
    vi.mocked(sendMail).mockClear();
    const before = await db.select().from(rateLimit);

    const existing = await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "email-verification" },
      "7.7.7.3",
    );
    const missing = await post(
      "/email-otp/send-verification-otp",
      { email: "nobody@example.com", type: "email-verification" },
      "7.7.7.4",
    );
    expect(existing.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
    const after = await db.select().from(rateLimit);
    expect(after.filter((r) => r.key.startsWith("email-otp:"))).toEqual(
      before.filter((r) => r.key.startsWith("email-otp:")),
    );
  });

  it("stores the code hashed, not as cleartext", async () => {
    await post(
      "/email-otp/send-verification-otp",
      { email: "a@example.com", type: "sign-in" },
      "7.7.7.7",
    );
    const code = /\b\d{6}\b/.exec(JSON.stringify(vi.mocked(sendMail).mock.calls[0]?.[0]))?.[0];
    expect(code).toBeDefined();
    const rows = await db
      .select()
      .from(verification)
      .where(eq(verification.identifier, "sign-in-otp-a@example.com"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.value).not.toContain(code);
  });
});
