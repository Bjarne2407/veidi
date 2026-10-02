import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { POW_HEADER } from "./proof-of-work";
import { addressKeys, networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { budgetAllKey, budgetDay } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 9, 1, 12);
const NET_A = "203.0.113.10";
const NET_B = "203.0.113.11";
const LIMITED = { message: "Too many requests. Please try again later." };

function at(sinceT0: number) {
  vi.setSystemTime(T0 + sinceT0);
}

let sends = 0;

// To an address of its own each time, so the address rules never refuse.
function send(headers: Record<string, string>, email?: string) {
  sends += 1;
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
      body: JSON.stringify({ email: email ?? `user${sends}@example.com`, type: "sign-in" }),
    }),
  );
}

function from(ip: string, solution?: string, email?: string) {
  const pow: Record<string, string> = solution === undefined ? {} : { [POW_HEADER]: solution };
  return send({ "cf-connecting-ip": ip, ...pow }, email);
}

// The challenge of a 403 POW_REQUIRED answer.
async function challengeOf(pending: Promise<Response>): Promise<string> {
  const res = await pending;
  const body = (await res.json()) as { code?: string; challenge?: string };
  expect([res.status, body.code]).toEqual([403, "POW_REQUIRED"]);
  expect(body.challenge).toEqual(expect.any(String));
  return body.challenge!;
}

function zeroBits(digest: Uint8Array): number {
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// `<challenge>.<nonce>` with the first nonce that solves it. With `length`, the
// nonce is padded with zeros so that the header has that many characters.
function solve(challenge: string, length = 0): string {
  const payload = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
  const { difficulty } = JSON.parse(payload) as { difficulty: number };
  for (let n = 0; ; n++) {
    const header = `${challenge}.${String(n).padStart(length - challenge.length - 1, "0")}`;
    const start = createHash("sha256").update(header).digest().subarray(0, 4);
    if (zeroBits(start) >= difficulty) return header;
  }
}

// Asks for `email` from `ip`, solves the challenge that comes back and asks again.
async function solvedSend(ip: string, email: string) {
  return from(ip, solve(await challengeOf(from(ip, undefined, email))), email);
}

async function seed(key: string, count: number, lastRequest: number) {
  await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count, lastRequest })
    .onConflictDoUpdate({ target: rateLimit.key, set: { count, lastRequest } });
}

// Sets the network's counts in windows that started at T0.
async function seedNetwork(ip: string, counts: { hour?: number; day?: number }) {
  const keys = await networkKeys(ip);
  if (counts.hour !== undefined) await seed(keys.hour, counts.hour, T0 + HOUR);
  if (counts.day !== undefined) await seed(keys.day, counts.day, T0 + DAY);
}

function stored() {
  return db.select().from(rateLimit);
}

async function networkCounts(ip: string | null) {
  const keys = await networkKeys(ip);
  const rows = await stored();
  const of = (key: string) => rows.find((row) => row.key === key)?.count ?? 0;
  return { hour: of(keys.hour), day: of(keys.day) };
}

async function prefixed(prefix: string) {
  return (await stored()).filter((row) => row.key.startsWith(prefix));
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  sends = 0;
  await resetDatabase();
  await setSignupMode("public");
  vi.mocked(sendMail).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the network keys", () => {
  it("are net-hour: and net-day: plus 64 hex, with no part of the address in them", async () => {
    const keys = await networkKeys(NET_A);
    expect(keys.hour).toMatch(/^net-hour:[0-9a-f]{64}$/);
    expect(keys.day).toBe(keys.hour.replace("net-hour:", "net-day:"));
    expect((await from(NET_A)).status).toBe(200);
    const rows = await prefixed("net-");
    expect(rows.map((row) => [row.key, row.count, row.lastRequest]).sort()).toEqual(
      [
        [keys.hour, 1, T0 + HOUR],
        [keys.day, 1, T0 + DAY],
      ].sort(),
    );
    expect(JSON.stringify(await stored())).not.toContain("203.0.113");
  });

  it("are shared by two IPv6 addresses in one /56 and not by one in another /56", async () => {
    const first = await networkKeys("2001:db8:1:200::1");
    expect(await networkKeys("2001:db8:1:2ff:aaaa:bbbb:cccc:dddd")).toEqual(first);
    expect(await networkKeys("2001:db8:1:300::1")).not.toEqual(first);
    expect(await networkKeys("2001:db8:2:200::1")).not.toEqual(first);
  });

  it("are the same for a compressed, a fully written and an upper-case spelling of one IPv6 address", async () => {
    const compressed = await networkKeys("2001:db8::1");
    expect(await networkKeys("2001:0db8:0000:0000:0000:0000:0000:0001")).toEqual(compressed);
    expect(await networkKeys("2001:DB8:0:0::1")).toEqual(compressed);
    expect(await networkKeys("2001:db8:0:100::1")).not.toEqual(compressed);
    expect(await networkKeys("::1")).toEqual(await networkKeys("0:0:0:0:0:0:0:1"));
    expect(await networkKeys("::1")).not.toEqual(await networkKeys("1::"));
  });

  it("count ::ffff:1.2.3.4 as 1.2.3.4 and ::ffff:5.6.7.8 as another network", async () => {
    const plain = await networkKeys("1.2.3.4");
    expect(await networkKeys("::ffff:1.2.3.4")).toEqual(plain);
    expect(await networkKeys("::ffff:102:304")).toEqual(plain);
    expect(await networkKeys("0:0:0:0:0:ffff:0102:0304")).toEqual(plain);
    expect(await networkKeys("::ffff:5.6.7.8")).not.toEqual(plain);
    expect(await networkKeys("::ffff:5.6.7.8")).toEqual(await networkKeys("5.6.7.8"));
    expect(await networkKeys("1.2.3.5")).not.toEqual(plain);
  });

  it("are the unknown keys without an address or with something that is none", async () => {
    const unknown = { hour: "net-hour:unknown", day: "net-day:unknown" };
    expect(await networkKeys(null)).toEqual(unknown);
    for (const text of ["", "nonsense", "1.2.3", "1.2.3.256", "1:2:3:4:5:6:7", "1::2::3", ":::"]) {
      expect(await networkKeys(text), text).toEqual(unknown);
    }
    expect(await networkKeys("1:2:3:4:5:6:7:8:9")).toEqual(unknown);
    expect(await networkKeys("1:2:3:4:5:6:7:8::")).toEqual(unknown);
    expect(await networkKeys("12345::1")).toEqual(unknown);
  });
});

describe("code sends per network", () => {
  it("asks the 11th send of an hour from one IPv4 address for a proof of work, lets it through with a solution and counts it once", async () => {
    for (let i = 0; i < 10; i++) {
      at(i * MINUTE);
      expect((await from(NET_A)).status).toBe(200);
    }
    const refused = await from(NET_A, undefined, "eleventh@example.com");
    expect(refused.status).toBe(403);
    expect(refused.statusText).toBe("FORBIDDEN");
    expect(Object.fromEntries(refused.headers)).toEqual({ "content-type": "application/json" });
    // The body as it goes over the wire: the auth error shape plus the challenge.
    const text = await refused.text();
    expect(text).toMatch(
      /^\{"code":"POW_REQUIRED","message":"Proof of work required","challenge":"[\w-]+\.[\w-]{43}"\}$/,
    );
    const body = JSON.parse(text) as Record<string, unknown>;
    expect(body).toEqual({
      code: "POW_REQUIRED",
      message: "Proof of work required",
      challenge: expect.stringMatching(/^[\w-]+\.[\w-]{43}$/) as unknown,
    });
    expect(await networkCounts(NET_A)).toEqual({ hour: 10, day: 10 });
    expect(await prefixed("addr-")).toHaveLength(30);
    expect(sendMail).toHaveBeenCalledTimes(10);

    const solution = solve(String(body.challenge));
    expect((await from(NET_A, solution, "eleventh@example.com")).status).toBe(200);
    expect(await networkCounts(NET_A)).toEqual({ hour: 11, day: 11 });
    expect(sendMail).toHaveBeenCalledTimes(11);

    // The hour window started with the first send; once it has ended no proof is needed.
    at(HOUR - 1);
    await challengeOf(from(NET_A));
    at(HOUR);
    expect((await from(NET_A)).status).toBe(200);
    expect(await networkCounts(NET_A)).toEqual({ hour: 1, day: 12 });
  });

  it("refuses a send from a network at 100 a day with the limiter's 429, also with a solution, and leaves the address uncounted", async () => {
    await seedNetwork(NET_A, { day: 100 });
    at(90 * MINUTE);
    const refused = await from(NET_A, undefined, "a@example.com");
    expect(refused.status).toBe(429);
    expect(refused.statusText).toBe("Too Many Requests");
    expect(Object.fromEntries(refused.headers)).toEqual({
      "content-type": "application/json",
      // The day window that started at T0 ends in 22.5 hours.
      "x-retry-after": String(22.5 * 60 * 60),
    });
    expect(await refused.json()).toEqual(LIMITED);

    await seed((await networkKeys(NET_A)).hour, 10, T0 + 2 * HOUR);
    const withSolution = await solvedSend(NET_A, "a@example.com");
    expect(withSolution.status).toBe(429);
    expect(await withSolution.json()).toEqual(LIMITED);
    expect(await prefixed("addr-")).toEqual([]);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("lets the 100th send of a day through and refuses the 101st", async () => {
    await seedNetwork(NET_A, { day: 99 });
    expect((await from(NET_A)).status).toBe(200);
    expect((await from(NET_A)).status).toBe(429);
    expect(await networkCounts(NET_A)).toEqual({ hour: 2, day: 101 });
    at(DAY - 1);
    expect((await from(NET_A)).status).toBe(429);
    at(DAY);
    expect((await from(NET_A)).status).toBe(200);
  });

  it("lets network B send after network A is capped", async () => {
    await seedNetwork(NET_A, { hour: 10, day: 100 });
    await challengeOf(from(NET_A));
    expect((await from(NET_B)).status).toBe(200);
    expect(await networkCounts(NET_B)).toEqual({ hour: 1, day: 1 });
  });

  it("counts two IPv6 addresses of one /56 together, and ::ffff:1.2.3.4 with 1.2.3.4", async () => {
    await seedNetwork("2001:db8:1:200::1", { hour: 10 });
    await challengeOf(from("2001:db8:1:2ff:aaaa:bbbb:cccc:dddd"));
    expect((await from("2001:db8:1:300::1")).status).toBe(200);

    await seedNetwork("1.2.3.4", { hour: 10 });
    await challengeOf(from("::ffff:1.2.3.4"));
    expect((await from("::ffff:5.6.7.8")).status).toBe(200);
  });

  it("counts requests with cf-connecting-ip A against A whatever x-forwarded-for says", async () => {
    for (const forged of ["198.51.100.1", "198.51.100.2", "2001:db8::9"]) {
      const res = await send({ "cf-connecting-ip": NET_A, "x-forwarded-for": forged });
      expect(res.status).toBe(200);
    }
    expect(await networkCounts(NET_A)).toEqual({ hour: 3, day: 3 });
    expect(await prefixed("net-")).toHaveLength(2);
  });

  it("counts a request with only x-forwarded-for under the unknown keys", async () => {
    expect((await send({ "x-forwarded-for": NET_A })).status).toBe(200);
    expect(await networkCounts(null)).toEqual({ hour: 1, day: 1 });
    expect((await prefixed("net-")).map((row) => row.key).sort()).toEqual([
      "net-day:unknown",
      "net-hour:unknown",
    ]);
  });

  it("needs no solution from a fresh network with the day's budget at 135 and needs one at 136", async () => {
    expect(budgetAllKey(T0)).toBe("budget:2026-10-01:all");
    await seed(budgetAllKey(T0), 135, T0 + DAY);
    expect((await from(NET_A)).status).toBe(200);

    await seed(budgetAllKey(T0), 136, T0 + DAY);
    await challengeOf(from(NET_B, undefined, "b@example.com"));
    expect(await networkCounts(NET_B)).toEqual({ hour: 0, day: 0 });
    expect((await solvedSend(NET_B, "b@example.com")).status).toBe(200);
    expect(await networkCounts(NET_B)).toEqual({ hour: 1, day: 1 });
  });

  it("names the budget day by the date that starts 30 minutes after it does, in Brevo's zone", () => {
    // 2026-10-01 is summer time in Paris: its midnight is 22:00 UTC the day before.
    expect(budgetDay(Date.UTC(2026, 9, 1, 21, 29, 59, 999))).toBe("2026-10-01");
    expect(budgetDay(Date.UTC(2026, 9, 1, 21, 30))).toBe("2026-10-02");
    // Winter time: midnight is 23:00 UTC.
    expect(budgetDay(Date.UTC(2026, 11, 1, 22, 29, 59, 999))).toBe("2026-12-01");
    expect(budgetDay(Date.UTC(2026, 11, 1, 22, 30))).toBe("2026-12-02");
  });

  it("answers a header with no dot, one that isn't base64url, one whose payload isn't JSON and one over 512 characters with a fresh challenge each", async () => {
    await seedNetwork(NET_A, { hour: 10 });
    const email = "a@example.com";
    const challenge = await challengeOf(from(NET_A, undefined, email));
    const [, signature] = challenge.split(".");
    const tooLong = solve(challenge, 513);
    expect(tooLong).toHaveLength(513);
    const malformed = [
      "no-dot-at-all",
      "!!!.???.1",
      `${btoa("not json").replaceAll("=", "")}.${signature}.1`,
      tooLong,
    ];
    const seen = new Set([challenge]);
    for (const header of malformed) {
      seen.add(await challengeOf(from(NET_A, header, email)));
    }
    expect(seen.size).toBe(malformed.length + 1);
    expect(await networkCounts(NET_A)).toEqual({ hour: 10, day: 0 });
    expect(await prefixed("pow-used:")).toEqual([]);
    // The length is what refused the last one: the same challenge solved in 512 characters passes.
    expect((await from(NET_A, solve(challenge, 512), email)).status).toBe(200);
  });

  it("leaves the address counts unchanged when the network step refuses", async () => {
    const email = "a@example.com";
    const keys = Object.values(await addressKeys(email));
    await seedNetwork(NET_A, { hour: 10 });
    await challengeOf(from(NET_A, undefined, email));
    await seedNetwork(NET_B, { day: 100 });
    expect((await from(NET_B, undefined, email)).status).toBe(429);
    expect((await stored()).filter((row) => keys.includes(row.key))).toEqual([]);

    // Not held back by a minute window either: the first counted send goes through.
    expect((await from("203.0.113.12", undefined, email)).status).toBe(200);
    expect((await stored()).filter((row) => keys.includes(row.key))).toHaveLength(3);
  });

  it("lets exactly 10 of 20 parallel sends from one fresh network through and asks the other 10 for a proof of work", async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, () => from(NET_A)));
    const statuses = answers.map((res) => res.status).sort();
    expect(statuses).toEqual([...Array<number>(10).fill(200), ...Array<number>(10).fill(403)]);
    for (const res of answers.filter((answer) => answer.status === 403)) {
      await challengeOf(Promise.resolve(res));
    }
    expect(await networkCounts(NET_A)).toEqual({ hour: 10, day: 10 });
    expect(sendMail).toHaveBeenCalledTimes(10);
  });
});
