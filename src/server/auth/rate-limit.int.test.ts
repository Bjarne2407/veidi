import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";

function send(email: string, ip: string) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": ip },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
}

async function statuses(sends: [string, string][]): Promise<number[]> {
  const out: number[] = [];
  for (const [email, ip] of sends) out.push((await send(email, ip)).status);
  return out;
}

const OK5 = [200, 200, 200, 200, 200];

describe("code send rate limits", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.mocked(sendMail).mockClear();
  });

  it("rejects the sixth send when both the IP and the email limit apply, and sends no mail for it", async () => {
    const sends = Array.from({ length: 6 }, (): [string, string] => ["a@example.com", "1.1.1.1"]);
    expect(await statuses(sends)).toEqual([...OK5, 429]);
    expect(sendMail).toHaveBeenCalledTimes(5);
  });

  it("limits one email across different IPs", async () => {
    const sends = Array.from({ length: 6 }, (_, i): [string, string] => [
      "a@example.com",
      `2.2.2.${i}`,
    ]);
    expect(await statuses(sends)).toEqual([...OK5, 429]);
  });

  it("limits one IP across different emails", async () => {
    const sends = Array.from({ length: 6 }, (_, i): [string, string] => [
      `user${i}@example.com`,
      "3.3.3.3",
    ]);
    expect(await statuses(sends)).toEqual([...OK5, 429]);
  });

  it("treats email case as the same address", async () => {
    const emails = [
      "a@example.com",
      "A@Example.com",
      "a@example.com",
      "A@EXAMPLE.COM",
      "a@example.com",
    ];
    const sends = emails.map((e, i): [string, string] => [e, `4.4.4.${i}`]);
    expect(await statuses(sends)).toEqual(OK5);
    expect(await send("a@example.com", "4.4.4.9")).toHaveProperty("status", 429);
  });

  it("counts a Kelvin-sign spelling against the same address as its lowercase form", async () => {
    const sends = Array.from({ length: 5 }, (_, i): [string, string] => [
      "kate@example.com",
      `5.5.5.${i}`,
    ]);
    expect(await statuses(sends)).toEqual(OK5);
    expect(await send("\u212Aate@example.com", "5.5.5.9")).toHaveProperty("status", 429);
    expect(sendMail).toHaveBeenCalledTimes(5);
  });

  it("allows a send again once the window has passed", async () => {
    const sends = Array.from({ length: 6 }, (): [string, string] => ["a@example.com", "5.5.5.5"]);
    expect(await statuses(sends)).toEqual([...OK5, 429]);

    const rows = await db.select().from(rateLimit);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const row of rows) {
      await db
        .update(rateLimit)
        .set({ lastRequest: row.lastRequest - 601_000 })
        .where(eq(rateLimit.id, row.id));
    }
    expect((await send("a@example.com", "5.5.5.5")).status).toBe(200);
  });

  it("does not count a request without a valid email", async () => {
    for (let i = 0; i < 6; i++) {
      expect((await send("not-an-email", `6.6.6.${i}`)).status).toBe(400);
    }
    expect((await send("not-an-email", "6.6.6.9")).status).toBe(400);
    const keys = (await db.select().from(rateLimit)).map((r) => r.key);
    expect(keys.filter((k) => k.startsWith("email-otp:"))).toEqual([]);
  });

  describe("guest sign-in", () => {
    function guest(ip: string) {
      return auth.handler(
        new Request(`${ORIGIN}/api/auth/sign-in/anonymous`, {
          method: "POST",
          headers: { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": ip },
          body: "{}",
        }),
      );
    }

    async function tenThenEleventh(ip: string): Promise<number[]> {
      const out: number[] = [];
      for (let i = 0; i < 11; i++) out.push((await guest(ip)).status);
      return out;
    }

    it("allows ten per hour per IP, rejects the eleventh without a user row, and spares other IPs", async () => {
      expect(await tenThenEleventh("7.7.7.7")).toEqual([...Array<number>(10).fill(200), 429]);
      expect(await db.select().from(user)).toHaveLength(10);
      expect((await guest("7.7.7.8")).status).toBe(200);
      expect(await db.select().from(user)).toHaveLength(11);
    });

    it("allows a guest sign-in again once the hour has passed", async () => {
      expect(await tenThenEleventh("7.7.7.9")).toContain(429);
      await db.update(rateLimit).set({ lastRequest: Date.now() - 3_601_000 });
      expect((await guest("7.7.7.9")).status).toBe(200);
    });
  });
});
