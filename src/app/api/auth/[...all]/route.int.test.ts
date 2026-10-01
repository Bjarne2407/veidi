import { beforeEach, describe, expect, it, vi } from "vitest";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { GET, POST } from "./route";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";

function post(path: string, body: string | undefined, headers: Record<string, string> = {}) {
  return POST(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
      body: body ?? null,
    }),
  );
}

function sessionCookie(res: Response): string {
  const cookie = res.headers.getSetCookie().find((c) => c.includes("session_token="));
  return cookie?.split(";")[0] ?? "";
}

describe("/api/auth/*", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockReset().mockResolvedValue(undefined);
  });

  describe("an oversized body", () => {
    // 20 KiB that Better Auth would take: JSON.parse ignores trailing spaces.
    const big = "{}".padEnd(20 * 1024, " ");

    it.each([
      ["a true Content-Length", { "content-length": String(big.length) }],
      ["no Content-Length", {}],
      ["a Content-Length that lies", { "content-length": "2" }],
    ])("sent with %s gets 400 and never reaches Better Auth", async (_name, headers) => {
      const res = await post("/sign-in/anonymous", big, headers);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
      expect(await db.select().from(user)).toHaveLength(0);
    });
  });

  describe("a body under the cap", () => {
    it("signs a guest in and the session cookie works on GET", async () => {
      const res = await post("/sign-in/anonymous", "{}");
      expect(res.status).toBe(200);
      const cookie = sessionCookie(res);
      expect(cookie).not.toBe("");

      const session = await GET(
        new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }),
      );
      expect(session.status).toBe(200);
      const [row] = await db.select().from(user);
      expect(await session.json()).toMatchObject({ user: { id: row?.id } });
    });

    it("reaches Better Auth with the JSON it was sent", async () => {
      const body = JSON.stringify({ email: "anna@example.com", type: "sign-in" });
      const res = await post("/email-otp/send-verification-otp", body, {
        "content-length": String(body.length),
      });
      expect(res.status).toBe(200);
      expect(vi.mocked(sendMail).mock.calls[0]?.[0].to).toBe("anna@example.com");
    });

    it("passes a POST without a body through", async () => {
      const cookie = sessionCookie(await post("/sign-in/anonymous", "{}"));
      const res = await post("/sign-out", undefined, { cookie });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ success: true });
    });
  });
});
