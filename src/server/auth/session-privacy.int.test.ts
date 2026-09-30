import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";

function post(path: string, body: unknown) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": "203.0.113.7",
        "user-agent": "Mozilla/5.0 (Test)",
      },
      body: JSON.stringify(body),
    }),
  );
}

async function expectOneSessionWithoutIpOrUa(): Promise<void> {
  const rows = await db.select().from(session);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.ipAddress ?? "").toBe("");
  expect(rows[0]?.userAgent ?? "").toBe("");
}

describe("session rows (L8)", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("stores no IP address or user agent for a guest session", async () => {
    const res = await post("sign-in/anonymous", {});
    expect(res.status).toBe(200);
    await expectOneSessionWithoutIpOrUa();
  });

  it("stores no IP address or user agent for an email sign-in session", async () => {
    const sent = await post("email-otp/send-verification-otp", { email: EMAIL, type: "sign-in" });
    expect(sent.status).toBe(200);
    const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
    const otp = /\b(\d{6})\b/.exec(text)?.[1] ?? "";

    const res = await post("sign-in/email-otp", { email: EMAIL, otp });
    expect(res.status).toBe(200);
    await expectOneSessionWithoutIpOrUa();
  });
});
