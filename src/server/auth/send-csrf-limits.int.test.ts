import { createHash } from "node:crypto";

import { like } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { POW_HEADER } from "./proof-of-work";
import { addressKeys, betterAuthKey, networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { budgetDayEnd, budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn() }));

// The app's own origin: the one Better Auth trusts with the checks on.
const ORIGIN = new URL(env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 9, 1, 12);
const IP = "203.0.113.9";
const MEMBER = "member@example.com";
const STRANGER = "stranger@example.com";
const EVIL = "https://evil.example";
const INVALID_ORIGIN = '{"message":"Invalid origin","code":"INVALID_ORIGIN"}';
const JSON_ONLY = [["content-type", "application/json"]];
// A solve is about 2^17 hashes with an unbounded tail. The default 5 s is the
// runner's speed, not the test's subject.
const SOLVE_TIMEOUT_MS = 60_000;

function send(email: string, headers: Record<string, string>) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": IP, ...headers },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
}

// Everything a client sees of an answer.
async function answerOf(res: Response) {
  return { status: res.status, body: await res.text(), headers: [...res.headers].sort() };
}

async function seed(key: string, count: number, lastRequest: number) {
  await db.insert(rateLimit).values({ id: crypto.randomUUID(), key, count, lastRequest });
}

// The whole of rate_limit as sorted [key, count, lastRequest] triples.
async function rows() {
  const all = await db.select().from(rateLimit);
  return all.map((row): [string, number, number] => [row.key, row.count, row.lastRequest]).sort();
}

async function burstRow(): Promise<[string, number, number]> {
  const key = await betterAuthKey(`${IP}|${SEND_OTP_PATH}`);
  const found = (await db.select().from(rateLimit)).find((row) => row.key === key);
  return [key, found?.count ?? 0, found?.lastRequest ?? 0];
}

function zeroBits(digest: Uint8Array): number {
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// `<challenge>.<nonce>` with the first nonce that solves it.
function solve(challenge: string): string {
  const text = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
  const { difficulty } = JSON.parse(text) as { difficulty: number };
  for (let nonce = 0; ; nonce++) {
    const header = `${challenge}.${nonce}`;
    const start = createHash("sha256").update(header).digest().subarray(0, 4);
    if (zeroBits(start) >= difficulty) return header;
  }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.mocked(sendMail).mockReset();
  vi.mocked(sendMail).mockResolvedValue(undefined);
  await resetDatabase();
  await setSignupMode("invite");
  await db.insert(user).values({ id: "member", name: "", email: MEMBER, emailVerified: true });
  // Better Auth skips its origin and CSRF checks under a test runner. Switch them on.
  (await auth.$context).skipOriginCheck = false;
});

afterEach(async () => {
  await flushBackground();
  (await auth.$context).skipOriginCheck = true;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a code request the send route's CSRF check refuses, with counters already seeded", () => {
  it("a refused request leaves seeded counts and windows as they were", async () => {
    await setSignupMode("public");
    const network = await networkKeys(IP);
    const address = await addressKeys(STRANGER);
    const day = budgetKeys(T0);
    const seeded: [string, number, number][] = [
      [network.hour, 3, T0 + HOUR],
      [network.day, 3, T0 + DAY],
      [address.hour, 2, T0 + HOUR],
      [address.day, 2, T0 + DAY],
      [day.all, 134, budgetDayEnd(T0)],
      [day.new, 7, budgetDayEnd(T0)],
    ];
    for (const [key, count, lastRequest] of seeded) await seed(key, count, lastRequest);

    const answer = await answerOf(await send(STRANGER, { origin: EVIL }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
    // Exactly the six seeded rows and the burst row: no addr-min and no marker row.
    expect(await rows()).toEqual([...seeded, await burstRow()].sort());
    expect((await burstRow())[1]).toBe(1);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it(
    "a refused request does not use up a solved challenge",
    { timeout: SOLVE_TIMEOUT_MS },
    async () => {
      const { hour } = await networkKeys(IP);
      await seed(hour, 10, T0 + HOUR);
      const own = { origin: ORIGIN };

      const needed = await send(MEMBER, own);
      const body = (await needed.json()) as { code?: string; challenge?: string };
      expect([needed.status, body.code]).toEqual([403, "POW_REQUIRED"]);
      const solution = solve(body.challenge!);

      const refused = await answerOf(await send(MEMBER, { origin: EVIL, [POW_HEADER]: solution }));
      await flushBackground();
      expect(refused).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
      expect(await db.select().from(rateLimit).where(like(rateLimit.key, "pow-used:%"))).toEqual(
        [],
      );
      expect((await rows()).find(([key]) => key === hour)?.[1]).toBe(10);

      const honest = await send(MEMBER, { ...own, [POW_HEADER]: solution });
      await flushBackground();
      expect(honest.status).toBe(200);
      expect(sendMail).toHaveBeenCalledTimes(1);
    },
  );

  it("the CSRF refusal comes before the proof of work", async () => {
    const { hour } = await networkKeys(IP);
    await seed(hour, 10, T0 + HOUR);

    const answer = await answerOf(await send(MEMBER, { origin: EVIL }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
    expect((await rows()).find(([key]) => key === hour)?.[1]).toBe(10);
  });

  it("the CSRF refusal comes before the address rule", async () => {
    const { minute } = await addressKeys(MEMBER);
    await seed(minute, 1, T0 + 60_000);

    const answer = await answerOf(await send(MEMBER, { origin: EVIL }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
    expect(await rows()).toEqual([[minute, 1, T0 + 60_000], await burstRow()].sort());
    expect((await burstRow())[1]).toBe(1);
  });
});
