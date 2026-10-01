import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { POW_HEADER } from "./proof-of-work";
import { SEND_OTP_PATH } from "./rate-limit";
import { budgetDayEnd, budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Summer time in Paris: the budget day 2026-10-01 ends at 21:30 UTC.
const T0 = Date.UTC(2026, 9, 1, 12);
const END = Date.UTC(2026, 9, 1, 21, 30);
const KEYS = budgetKeys(T0);
const MEMBER = "member@example.com";
const LIMITED = { message: "Too many requests. Please try again later." };

let requests = 0;

// From a network of its own each time, and by default to an address of its own,
// so the network and address rules never refuse.
function send(email?: string, solution?: string) {
  requests += 1;
  const pow: Record<string, string> = solution === undefined ? {} : { [POW_HEADER]: solution };
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `198.51.${Math.floor(requests / 250)}.${(requests % 250) + 1}`,
        ...pow,
      },
      body: JSON.stringify({ email: email ?? `new${requests}@example.com`, type: "sign-in" }),
    }),
  );
}

function zeroBits(digest: Uint8Array): number {
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// `<challenge>.<nonce>` with the first nonce that solves it.
function solve(challenge: string): string {
  const payload = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
  const { difficulty } = JSON.parse(payload) as { difficulty: number };
  for (let nonce = 0; ; nonce++) {
    const header = `${challenge}.${nonce}`;
    const start = createHash("sha256").update(header).digest().subarray(0, 4);
    if (zeroBits(start) >= difficulty) return header;
  }
}

// The solved challenge for `email`. Above half the budget every send needs one.
async function solutionFor(email: string): Promise<string> {
  const res = await send(email);
  const body = (await res.json()) as { code?: string; challenge?: string };
  expect([res.status, body.code]).toEqual([403, "POW_REQUIRED"]);
  return solve(body.challenge!);
}

async function solvedSend(email = `solved${requests}@example.com`) {
  return send(email, await solutionFor(email));
}

async function seed(key: string, count: number) {
  await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count, lastRequest: END })
    .onConflictDoUpdate({ target: rateLimit.key, set: { count } });
}

// The budget rows as [key, count, lastRequest], sorted by key.
async function budgetRows() {
  const rows = await db.select().from(rateLimit);
  return rows
    .filter((row) => row.key.startsWith("budget:"))
    .map((row) => [row.key, row.count, row.lastRequest])
    .sort();
}

// The two counts, null where the row doesn't exist.
async function counts() {
  const rows = new Map((await budgetRows()).map(([key, count]) => [key, count]));
  return { all: rows.get(KEYS.all) ?? null, new: rows.get(KEYS.new) ?? null };
}

function mailsTo(to: string) {
  return vi.mocked(sendMail).mock.calls.filter(([mail]) => mail.to === to);
}

async function addUser(email: string, isAnonymous = false) {
  await db.insert(user).values({ id: crypto.randomUUID(), name: "", email, isAnonymous });
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  requests = 0;
  await resetDatabase();
  await setSignupMode("public");
  vi.mocked(sendMail).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the day's budget of code mails", () => {
  it("refuses the 151st new-address send of a day with the limiter's 429 and still lets an existing-account send through", async () => {
    await seed(KEYS.all, 150);
    await seed(KEYS.new, 150);
    await addUser(MEMBER);
    const refused = await solvedSend("stranger@example.com");
    expect(refused.status).toBe(429);
    expect(refused.statusText).toBe("Too Many Requests");
    expect(Object.fromEntries(refused.headers)).toEqual({
      "content-type": "application/json",
      // The budget day ends 9.5 hours after T0.
      "x-retry-after": String(9.5 * 60 * 60),
    });
    expect(await refused.json()).toEqual(LIMITED);
    expect(await counts()).toEqual({ all: 150, new: 150 });
    expect(sendMail).not.toHaveBeenCalled();

    expect((await solvedSend(MEMBER)).status).toBe(200);
    expect(await counts()).toEqual({ all: 151, new: 150 });
    expect(mailsTo(MEMBER)).toHaveLength(1);
  });

  it("counts an address that only a guest has as new, and an account's address in any spelling as its account", async () => {
    await seed(KEYS.all, 150);
    await seed(KEYS.new, 150);
    await addUser("guest@example.com", true);
    await addUser(MEMBER);
    expect((await solvedSend("guest@example.com")).status).toBe(429);
    expect((await solvedSend("Member@Example.com")).status).toBe(200);
    expect(await counts()).toEqual({ all: 151, new: 150 });
  });

  it("lets the 150th new-address send through and counts it in both rows", async () => {
    await seed(KEYS.all, 149);
    await seed(KEYS.new, 149);
    expect((await solvedSend()).status).toBe(200);
    expect(await counts()).toEqual({ all: 150, new: 150 });
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("lets the 270th send of either kind through and refuses the 271st of either kind", async () => {
    await addUser(MEMBER);
    await addUser("other@example.com");
    await seed(KEYS.all, 269);
    await seed(KEYS.new, 100);
    expect((await solvedSend()).status).toBe(200);
    expect(await counts()).toEqual({ all: 270, new: 101 });
    const refused = await solvedSend(MEMBER);
    expect([refused.status, await refused.json()]).toEqual([429, LIMITED]);
    expect((await solvedSend()).status).toBe(429);
    expect(await counts()).toEqual({ all: 270, new: 101 });
    expect(mailsTo(MEMBER)).toEqual([]);

    await seed(KEYS.all, 269);
    expect((await solvedSend("other@example.com")).status).toBe(200);
    expect(await counts()).toEqual({ all: 270, new: 101 });
    expect(mailsTo("other@example.com")).toHaveLength(1);
  });

  it("leaves both rows as they were when a new-address send is refused at 270, also when no new-address row exists yet", async () => {
    await seed(KEYS.all, 270);
    expect((await solvedSend()).status).toBe(429);
    expect(await budgetRows()).toEqual([[KEYS.all, 270, END]]);

    await seed(KEYS.new, 10);
    expect((await solvedSend()).status).toBe(429);
    expect(await counts()).toEqual({ all: 270, new: 10 });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("gives two concurrent sends at 269 exactly one 200 and one 429", async () => {
    await addUser(MEMBER);
    await seed(KEYS.all, 269);
    const solutions = [await solutionFor(MEMBER), await solutionFor("new@example.com")];
    const answers = await Promise.all([
      send(MEMBER, solutions[0]),
      send("new@example.com", solutions[1]),
    ]);
    expect(answers.map((res) => res.status).sort()).toEqual([200, 429]);
    expect((await counts()).all).toBe(270);
    expect([...mailsTo(MEMBER), ...mailsTo("new@example.com")]).toHaveLength(1);
  });

  it("lets exactly 3 of 10 parallel new-address sends through at 147 and raises the total by 3", async () => {
    await seed(KEYS.all, 100);
    await seed(KEYS.new, 147);
    const answers = await Promise.all(Array.from({ length: 10 }, () => send()));
    expect(answers.filter((res) => res.status === 200)).toHaveLength(3);
    expect(answers.filter((res) => res.status === 429)).toHaveLength(7);
    expect(await counts()).toEqual({ all: 103, new: 150 });
    expect(sendMail).toHaveBeenCalledTimes(3);
  });
});

describe("the budget day", () => {
  const parisTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  it.each([
    ["a winter-time date", Date.UTC(2026, 10, 30, 22, 30), "11-30", "12-01", 24],
    ["a summer-time date", Date.UTC(2026, 5, 30, 21, 30), "06-30", "07-01", 24],
    ["the date the clock goes forward", Date.UTC(2026, 2, 28, 22, 30), "03-28", "03-29", 23],
    ["the date the clock goes back", Date.UTC(2026, 9, 24, 21, 30), "10-24", "10-25", 25],
  ])(
    "starts 30 minutes before midnight in Paris on %s: a send 1 ms earlier counts in the old day, one at the boundary in the new day",
    async (_name, start, before, day, hours) => {
      expect(parisTime.format(start)).toBe("23:30");
      const end = start + hours * HOUR;
      expect(parisTime.format(end)).toBe("23:30");
      expect([budgetDayEnd(start - 1), budgetDayEnd(start), budgetDayEnd(end - 1)]).toEqual([
        start,
        end,
        end,
      ]);

      vi.setSystemTime(start - 1);
      expect((await send()).status).toBe(200);
      const old = [
        [`budget:2026-${before}:all`, 1, start],
        [`budget:2026-${before}:new`, 1, start],
      ];
      expect(await budgetRows()).toEqual(old);

      vi.setSystemTime(start);
      expect((await send()).status).toBe(200);
      // The row's lastRequest is the next boundary, 23, 24 or 25 hours on.
      expect(await budgetRows()).toEqual([
        ...old,
        [`budget:2026-${day}:all`, 1, end],
        [`budget:2026-${day}:new`, 1, end],
      ]);
    },
  );

  it("keeps a budget row for at most 31.5 hours from its first write to the retention run after its day, within the 48 hours of L8", () => {
    // Every budget day of two years. The retention run is daily at 04:00 UTC
    // (wrangler.jsonc) and deletes a row at the first run at or after its window's end.
    let [longestDay, longestWait, longestLife] = [0, 0, 0];
    let start = budgetDayEnd(Date.UTC(2026, 0, 1));
    for (let i = 0; i < 730; i++) {
      const end = budgetDayEnd(start);
      const run = Math.ceil((end - 4 * HOUR) / DAY) * DAY + 4 * HOUR;
      longestDay = Math.max(longestDay, end - start);
      longestWait = Math.max(longestWait, run - end);
      longestLife = Math.max(longestLife, run - start);
      start = end;
    }
    // The bound of the plan's storage section: the longest window plus the
    // longest wait for the run, though the two never fall on one day.
    const worstCase = (longestDay + longestWait) / HOUR;
    console.info(
      `[send-budget] worst-case budget row lifetime: ${worstCase} h (longest day ${longestDay / HOUR} h + longest wait for the 04:00 UTC run ${longestWait / HOUR} h); longest of any real day: ${longestLife / HOUR} h`,
    );
    expect([longestDay / HOUR, longestWait / HOUR, longestLife / HOUR]).toEqual([25, 6.5, 30.5]);
    expect(worstCase).toBe(31.5);
    expect(worstCase).toBeLessThanOrEqual(48);
  });
});
