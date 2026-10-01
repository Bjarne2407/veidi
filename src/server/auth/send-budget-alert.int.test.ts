import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { runScheduledRetention } from "@/server/retention";
import { resetDatabase } from "@/test/db";

import { POW_HEADER } from "./proof-of-work";
import { SEND_OTP_PATH } from "./rate-limit";
import { budgetDayEnd, budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
// Summer time in Paris: the budget day 2026-10-01 ends at 21:30 UTC.
const T0 = Date.UTC(2026, 9, 1, 12);
const END = Date.UTC(2026, 9, 1, 21, 30);
const KEYS = budgetKeys(T0);
const OPS = "ops@example.com";
const MEMBER = "member@example.com";
const ALERT_TEXT =
  "Veidi has sent 216 of today's 270 code mails, 91 of them to addresses without an account (limit 150).";
const ALERT = {
  to: OPS,
  subject: "Code mails at 80 % of today's budget",
  text: ALERT_TEXT,
  html: `<p>${ALERT_TEXT}</p>`,
};
const operatorEmail = env.OPERATOR_EMAIL;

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

// Sets a count and leaves the lastRequest of a row that a send wrote.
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

async function allCount() {
  return (await budgetRows()).find(([key]) => key === KEYS.all)?.[1];
}

function mailsTo(to: string) {
  return vi.mocked(sendMail).mock.calls.filter(([mail]) => mail.to === to);
}

// What the budget logged through console.info, as [message, counts].
function budgetLines(info: { mock: { calls: unknown[][] } }) {
  return info.mock.calls.filter(([message]) => String(message).startsWith("[send-budget]"));
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  requests = 0;
  await resetDatabase();
  await setSignupMode("public");
  env.OPERATOR_EMAIL = OPS;
  vi.mocked(sendMail).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  env.OPERATOR_EMAIL = operatorEmail;
});

describe("the budget's rows", () => {
  it("all have the budget day's end as lastRequest, and a prune 1 ms before it keeps the rows, the count and the alert marker", async () => {
    expect((await send()).status).toBe(200);
    expect(await budgetRows()).toEqual([
      [KEYS.all, 1, END],
      [KEYS.new, 1, END],
    ]);
    await seed(KEYS.all, 134);
    expect((await send()).status).toBe(200);
    await seed(KEYS.all, 215);
    expect((await solvedSend()).status).toBe(200);
    const rows = [
      [KEYS.alert, 1, END],
      [KEYS.all, 216, END],
      [KEYS.log50, 1, END],
      [KEYS.log80, 1, END],
      [KEYS.new, 3, END],
    ];
    expect(budgetDayEnd(T0)).toBe(END);
    expect(await budgetRows()).toEqual(rows);
    expect(mailsTo(OPS)).toHaveLength(1);

    await runScheduledRetention(db, END - 1);
    expect(await budgetRows()).toEqual(rows);
    // The next send counts on from the kept count, and no second alert goes out.
    vi.setSystemTime(END - 1);
    expect((await solvedSend()).status).toBe(200);
    expect(await budgetRows()).toEqual([
      rows[0],
      [KEYS.all, 217, END],
      rows[2],
      rows[3],
      [KEYS.new, 4, END],
    ]);
    expect(mailsTo(OPS)).toHaveLength(1);
  });

  it("hold no address", async () => {
    await db.insert(user).values({ id: "member", name: "", email: MEMBER });
    await seed(KEYS.all, 134);
    expect((await send(MEMBER)).status).toBe(200);
    expect((await send("stranger@example.com")).status).toBe(200);
    const rows = await db.select().from(rateLimit);
    const budget = rows.filter((row) => row.key.startsWith("budget:"));
    expect(budget.map((row) => row.key).sort()).toEqual([KEYS.all, KEYS.log50, KEYS.new]);
    for (const row of budget) {
      expect(row.key).toMatch(/^budget:2026-10-01:(all|new|log50)$/);
      expect(JSON.stringify(row)).not.toMatch(/@|member|stranger|example/);
    }
  });
});

describe("the budget alert", () => {
  it("is mailed to the operator once when the count crosses 216, with counts only", async () => {
    await seed(KEYS.all, 215);
    await seed(KEYS.new, 90);
    expect((await solvedSend()).status).toBe(200);
    expect(mailsTo(OPS)).toEqual([[ALERT]]);
    expect((await solvedSend()).status).toBe(200);
    expect(await allCount()).toBe(217);
    expect(mailsTo(OPS)).toHaveLength(1);
  });

  it("is mailed once when two concurrent sends cross 216", async () => {
    await seed(KEYS.all, 215);
    const solutions = [await solutionFor("a@example.com"), await solutionFor("b@example.com")];
    const answers = await Promise.all([
      send("a@example.com", solutions[0]),
      send("b@example.com", solutions[1]),
    ]);
    expect(answers.map((res) => res.status)).toEqual([200, 200]);
    expect(await allCount()).toBe(217);
    expect(mailsTo(OPS)).toHaveLength(1);
    expect(mailsTo(OPS)[0]![0].text).toMatch(/^Veidi has sent 21[67] of today's 270 code mails, /);
  });

  it("is one log line with counts only, and no mail, when OPERATOR_EMAIL is unset", async () => {
    env.OPERATOR_EMAIL = undefined;
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await seed(KEYS.all, 215);
    await seed(KEYS.new, 90);
    expect((await solvedSend("someone@example.com")).status).toBe(200);
    expect((await solvedSend()).status).toBe(200);
    const lines = budgetLines(info);
    info.mockRestore();
    const unmailed = lines.filter(([message]) => String(message).includes("OPERATOR_EMAIL"));
    expect(unmailed).toEqual([
      [
        "[send-budget] no OPERATOR_EMAIL, alert not mailed",
        { day: "2026-10-01", sent: 216, toNewAddresses: 91, max: 270 },
      ],
    ]);
    expect(JSON.stringify(lines)).not.toMatch(/@|someone|example/);
    // The two codes, and nothing else.
    expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.subject)).not.toContain(
      ALERT.subject,
    );
    expect(sendMail).toHaveBeenCalledTimes(2);
  });

  it("that fails is logged with its reason, and the code is still mailed", async () => {
    vi.mocked(sendMail).mockImplementation(({ to }) => {
      if (to !== OPS) return Promise.resolve();
      return Promise.reject(new Error("Brevo rejected the mail: HTTP 500"));
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await seed(KEYS.all, 215);
    expect((await solvedSend("someone@example.com")).status).toBe(200);
    const logged = [...errors.mock.calls];
    errors.mockRestore();
    expect(logged).toEqual([
      [
        "[send-budget] budget alert or log line failed",
        { reason: "Brevo rejected the mail: HTTP 500" },
      ],
    ]);
    expect(mailsTo("someone@example.com")).toHaveLength(1);
  });
});

describe("the budget's log lines", () => {
  it("appear once each at 50, 80 and 100 % of the budget, with counts only", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await seed(KEYS.all, 134);
    for (let i = 0; i < 2; i++) expect((await send()).status).toBe(200);
    await seed(KEYS.all, 215);
    for (let i = 0; i < 2; i++) expect((await solvedSend()).status).toBe(200);
    await seed(KEYS.all, 269);
    expect((await solvedSend()).status).toBe(200);
    expect((await solvedSend()).status).toBe(429);
    const lines = budgetLines(info);
    info.mockRestore();
    const line = (percent: number, sent: number, toNewAddresses: number) => [
      `[send-budget] code mails at ${percent} % of the day's budget`,
      { day: "2026-10-01", sent, toNewAddresses, max: 270 },
    ];
    expect(lines).toEqual([line(50, 135, 1), line(80, 216, 3), line(100, 270, 5)]);
  });
});
