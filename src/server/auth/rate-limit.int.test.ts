import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import {
  addressKeys,
  betterAuthKey,
  consume,
  GUEST_SIGN_IN_PATH,
  rateLimitStorage,
  SEND_OTP_PATH,
} from "./rate-limit";
import { budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 9, 1, 12);
const A = "a@example.com";
const OK = [200, null];
const LIMITED = { message: "Too many requests. Please try again later." };
// Keys of Veidi's own counters, old and new; Better Auth's rows are not among them.
const OWN_COUNTER = /^(addr-|net-|budget:|email-otp:)/;

// The hook and Better Auth read the clock themselves. Only Date is faked, so
// the database driver's timers keep running.
function at(sinceT0: number) {
  vi.setSystemTime(T0 + sinceT0);
}

function post(path: string, body: unknown, ip?: string) {
  const from: Record<string, string> = ip === undefined ? {} : { "cf-connecting-ip": ip };
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", ...from },
      body: JSON.stringify(body),
    }),
  );
}

let sends = 0;

// From its own IP each time, unless the test is about the IP.
function send(email: string, ip?: string) {
  sends += 1;
  return post(SEND_OTP_PATH, { email, type: "sign-in" }, ip ?? `10.1.1.${sends}`);
}

function guest(ip: string) {
  return post(GUEST_SIGN_IN_PATH, {}, ip);
}

// Status and X-Retry-After.
async function answer(pending: Promise<Response>) {
  const res = await pending;
  return [res.status, res.headers.get("x-retry-after")];
}

async function shape(res: Response) {
  return {
    status: res.status,
    statusText: res.statusText,
    headers: Object.fromEntries(res.headers),
    body: await res.text(),
  };
}

function stored() {
  return db.select().from(rateLimit);
}

async function storedKeys() {
  return (await stored()).map((row) => row.key);
}

async function counts(email: string) {
  const keys = await addressKeys(email);
  const rows = await stored();
  const of = (key: string) => rows.find((row) => row.key === key)?.count ?? 0;
  return { minute: of(keys.minute), hour: of(keys.hour), day: of(keys.day) };
}

// Counts requests against Better Auth's row without making them.
async function setBetterAuthCount(ip: string, count: number) {
  const key = await betterAuthKey(`${ip}|${SEND_OTP_PATH}`);
  await db.update(rateLimit).set({ count }).where(eq(rateLimit.key, key));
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

describe("the counter primitive", () => {
  it("counts within a window, refuses above the max and starts a new window at the old one's end", async () => {
    expect(await consume("k", 2, 1000, 5000)).toEqual({ allowed: true, count: 1, windowEnd: 6000 });
    expect(await consume("k", 2, 1000, 5500)).toEqual({ allowed: true, count: 2, windowEnd: 6000 });
    const refused = { allowed: false, count: 3, windowEnd: 6000 };
    expect(await consume("k", 2, 1000, 5999)).toEqual(refused);
    expect(await consume("k", 2, 1000, 6000)).toEqual({ allowed: true, count: 1, windowEnd: 7000 });
  });
});

describe("code send limits per address", () => {
  it("refuses a second send 59 s after the first, uncounted by the hour and day rules, and allows one at 60 s", async () => {
    expect(await answer(send(A))).toEqual(OK);
    at(59 * SECOND);
    expect(await answer(send(A))).toEqual([429, "60"]);
    expect(await counts(A)).toEqual({ minute: 2, hour: 1, day: 1 });
    expect(sendMail).toHaveBeenCalledTimes(1);
    at(MINUTE);
    expect(await answer(send(A))).toEqual(OK);
  });

  it("refuses the sixth send within an hour, uncounted by the day rule, and allows one once the hour window has ended", async () => {
    for (let i = 0; i < 5; i++) {
      at(i * MINUTE);
      expect(await answer(send(A))).toEqual(OK);
    }
    at(5 * MINUTE);
    expect(await answer(send(A))).toEqual([429, "3600"]);
    expect(await counts(A)).toMatchObject({ hour: 6, day: 5 });
    // A refused try still starts a minute window, so the last check before the end is a minute early.
    at(HOUR - MINUTE);
    expect(await answer(send(A))).toEqual([429, "3600"]);
    at(HOUR);
    expect(await answer(send(A))).toEqual(OK);
  });

  it("refuses the eleventh send within a day, still just before the day window ends, and allows one at its end", async () => {
    for (let i = 0; i < 10; i++) {
      at(Math.floor(i / 5) * HOUR + (i % 5) * MINUTE);
      expect(await answer(send(A))).toEqual(OK);
    }
    at(2 * HOUR);
    expect(await answer(send(A))).toEqual([429, "86400"]);
    at(DAY - MINUTE);
    expect(await answer(send(A))).toEqual([429, "86400"]);
    at(DAY);
    expect(await answer(send(A))).toEqual(OK);
    expect(sendMail).toHaveBeenCalledTimes(11);
  });

  it("answers a refusal with the status, body and headers of a 429 from Better Auth's limiter", async () => {
    const ip = "198.51.100.1";
    await send("first@example.com", ip);
    await setBetterAuthCount(ip, 60);
    const theirs = await shape(await send("second@example.com", ip));
    await send(A);
    const ours = await shape(await send(A));
    expect(ours).toEqual(theirs);
    expect(ours).toMatchObject({ status: 429, body: JSON.stringify(LIMITED) });
    expect(ours.headers).toEqual({ "content-type": "application/json", "x-retry-after": "60" });
  });

  it("counts A@Example.com and a+x@example.com as a@example.com, but not a.b@example.com as ab@example.com", async () => {
    const emails = [A, "A@Example.com", "a+x@example.com", "a.b@example.com", "ab@example.com"];
    const statuses: number[] = [];
    for (const email of emails) statuses.push((await send(email)).status);
    expect(statuses).toEqual([200, 429, 429, 200, 200]);
    expect(await addressKeys("A+x@Example.com")).toEqual(await addressKeys(A));
    expect(await addressKeys("a.b@example.com")).not.toEqual(await addressKeys("ab@example.com"));
  });

  it("keeps an address whose local part starts with + whole, so two of them share no count", async () => {
    expect(await addressKeys("+x@example.com")).not.toEqual(await addressKeys("+y@example.com"));
  });

  it("mails a+x@example.com at that address and stores it only as addr-*: plus 64 hex, with lastRequest the window end", async () => {
    expect((await send("a+x@example.com")).status).toBe(200);
    expect(vi.mocked(sendMail).mock.calls.map((call) => call[0].to)).toEqual(["a+x@example.com"]);

    const keys = await addressKeys(A);
    for (const key of Object.values(keys))
      expect(key).toMatch(/^addr-(min|hour|day):[0-9a-f]{64}$/);
    const rows = await stored();
    const ends = rows
      .filter((row) => row.key.startsWith("addr-"))
      .map((r) => [r.key, r.lastRequest]);
    expect(Object.fromEntries(ends)).toEqual({
      [keys.minute]: T0 + MINUTE,
      [keys.hour]: T0 + HOUR,
      [keys.day]: T0 + DAY,
    });
    expect(JSON.stringify(rows)).not.toMatch(/example|a\+x/);
  });

  it("answers 200 to ten sends from one IP to ten addresses inside one minute", async () => {
    for (let i = 0; i < 10; i++) {
      at(i * 5 * SECOND);
      expect((await send(`user${i}@example.com`, "198.51.100.2")).status).toBe(200);
    }
  });
});

describe("Better Auth's limiter on the hashed store", () => {
  // Better Auth counts an IPv6 address by its /64.
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:3:4:5:6", "2001:0db8:0001:0002:0000:0000:0000:0000"],
  ])(
    "stores a send and a guest sign-in from %s as ba: plus 64 hex, with no IP or path in any column",
    async (ip, counted) => {
      expect((await send(A, ip)).status).toBe(200);
      expect((await guest(ip)).status).toBe(200);
      const rows = await stored();
      const keys = rows.map((row) => row.key);
      expect(keys).toContain(await betterAuthKey(`${counted}|${SEND_OTP_PATH}`));
      expect(keys).toContain(await betterAuthKey(`${counted}|${GUEST_SIGN_IN_PATH}`));
      // Two of Better Auth's, three of the address, two of the network and the
      // day's two budget counts, which name only the day.
      expect(keys).toHaveLength(9);
      const hashed = /^(ba|addr-(min|hour|day)|net-(hour|day)):[0-9a-f]{64}$/;
      const budget = keys.filter((key) => key.startsWith("budget:"));
      expect(budget.sort()).toEqual([budgetKeys(T0).all, budgetKeys(T0).new]);
      for (const key of keys.filter((each) => !budget.includes(each))) expect(key).toMatch(hashed);
      for (const plain of [ip, counted, "email-otp", "sign-in", "|"]) {
        expect(JSON.stringify(rows)).not.toContain(plain);
      }
    },
  );

  it("refuses the 61st send from one IP within 60 s with Better Auth's 429, uncounted for the address, and allows one after the window", async () => {
    const ip = "198.51.100.3";
    expect(await answer(send("u1@example.com", ip))).toEqual(OK);
    await setBetterAuthCount(ip, 59);
    at(30 * SECOND);
    expect(await answer(send("u60@example.com", ip))).toEqual(OK);
    at(45 * SECOND);
    const refused = await send("u61@example.com", ip);
    // 15 s are left of the window that started with the first send.
    expect(await answer(Promise.resolve(refused))).toEqual([429, "15"]);
    expect(await refused.json()).toEqual(LIMITED);
    expect(await counts("u61@example.com")).toEqual({ minute: 0, hour: 0, day: 0 });
    at(MINUTE);
    expect(await answer(send("u61@example.com", ip))).toEqual(OK);
  });

  it("counts a request without cf-connecting-ip under one shared key per path", async () => {
    // Better Auth reads NODE_ENV when it loads and, under test, takes a missing
    // IP as 127.0.0.1. Deployed, the key it hands the store is
    // no-trusted-ip|<path>, which no request can produce here, so the store is
    // called with that key directly.
    expect((await post(SEND_OTP_PATH, { email: A, type: "sign-in" })).status).toBe(200);
    const rule = { window: 60, max: 1 };
    const first = await rateLimitStorage.consume(`no-trusted-ip|${SEND_OTP_PATH}`, rule);
    expect(first).toEqual({ allowed: true, retryAfter: null });
    const rows = await stored();
    const keys = rows.map((row) => row.key);
    expect(keys).toContain(await betterAuthKey(`127.0.0.1|${SEND_OTP_PATH}`));
    expect(keys).toContain(await betterAuthKey(`no-trusted-ip|${SEND_OTP_PATH}`));
    expect(JSON.stringify(rows)).not.toMatch(/127\.0\.0\.1|no-trusted-ip|email-otp/);
  });

  it("leaves another key's expired row alone: Better Auth's own pruning no longer runs", async () => {
    const ip = "198.51.100.4";
    expect((await send(A, ip)).status).toBe(200);
    await db
      .insert(rateLimit)
      .values({ id: "seeded", key: "seeded-expired", count: 1, lastRequest: T0 - 2 * HOUR });
    at(2 * HOUR);
    expect((await send(A, ip)).status).toBe(200);
    // Better Auth's pruning was a background task.
    await flushBackground();
    expect(await storedKeys()).toContain("seeded-expired");
  });

  describe("guest sign-in", () => {
    it("allows ten per hour per IP, rejects the eleventh without a user row, and spares other IPs", async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) statuses.push((await guest("7.7.7.7")).status);
      expect(statuses).toEqual([...Array<number>(10).fill(200), 429]);
      expect(await db.select().from(user)).toHaveLength(10);
      expect((await guest("7.7.7.8")).status).toBe(200);
      expect(await db.select().from(user)).toHaveLength(11);
    });

    it("counts in a fixed hour from the first sign-in: after ten over 59 minutes an eleventh is refused inside it and goes through at minute 61", async () => {
      for (let i = 0; i < 10; i++) {
        at(Math.round((i * 59 * MINUTE) / 9));
        expect(await answer(guest("7.7.7.9"))).toEqual(OK);
      }
      at(59 * MINUTE + 30 * SECOND);
      expect(await answer(guest("7.7.7.9"))).toEqual([429, "30"]);
      at(61 * MINUTE);
      expect(await answer(guest("7.7.7.9"))).toEqual(OK);
    });
  });
});

describe("requests that are not counted for an address", () => {
  it("creates no address, network or budget row for an invalid email", async () => {
    expect((await send("not-an-email")).status).toBe(400);
    expect((await storedKeys()).filter((key) => OWN_COUNTER.test(key))).toEqual([]);
  });

  it("creates no address, network or budget row for a code type other than sign-in", async () => {
    const res = await post(SEND_OTP_PATH, { email: A, type: "forget-password" }, "6.6.6.1");
    expect(res.status).toBe(400);
    expect((await storedKeys()).filter((key) => OWN_COUNTER.test(key))).toEqual([]);
  });

  it("counts a Kelvin-sign spelling under the same keys as its lowercase form", async () => {
    // From one IP, so the network has one key per kind too.
    await send("kate@example.com", "6.6.6.2");
    await send("Kate@example.com", "6.6.6.2");
    const own = (await storedKeys()).filter((key) => OWN_COUNTER.test(key));
    expect(own.length).toBeGreaterThan(0);
    // One key per kind of counter: the second spelling made no key of its own.
    // A kind is the key without its hash; a budget key has none and is its own kind.
    const kinds = own.map((key) => key.replace(/:[0-9a-f]{64}$/, ""));
    expect(kinds.filter((kind) => !kind.startsWith("budget:")).sort()).toEqual([
      "addr-day",
      "addr-hour",
      "addr-min",
      "net-day",
      "net-hour",
    ]);
    expect(new Set(kinds).size).toBe(own.length);
    expect(await addressKeys("Kate@example.com")).toEqual(await addressKeys("kate@example.com"));
  });
});
