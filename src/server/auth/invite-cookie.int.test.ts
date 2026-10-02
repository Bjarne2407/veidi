import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INVITE_COOKIE } from "@/server/access";
import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { invite, rateLimit, user, verification } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { addressKeys, networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn() }));

// The app's own origin, as the other files of this folder read it.
const ORIGIN = new URL(env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
const T0 = Date.UTC(2026, 9, 1, 12);
const KEYS = budgetKeys(T0);
const MEMBER = "member@example.com";
const LONG = "a".repeat(65);
const FULL = "a".repeat(64);
// Sent as it is: better-call decodes the %00 into a NUL.
const NUL = "a%00b";
const SENT = {
  status: 200,
  body: '{"success":true}',
  headers: [["content-type", "application/json"]],
};
const CLOSED = {
  status: 403,
  body: '{"message":"signup_closed","code":"signup_closed"}',
  headers: [["content-type", "application/json"]],
};

let requests = 0;

// From a network of its own, so the network rule stays out. `ip` is returned
// through `lastIp` for a case that reads the rows of this request.
let lastIp = "";
function post(path: string, body: unknown, cookies: string[] = []) {
  requests += 1;
  lastIp = `203.0.113.${requests}`;
  const headers: Record<string, string> = {
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": lastIp,
  };
  if (cookies.length > 0) headers.cookie = cookies.join("; ");
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

function send(email: string, cookies: string[] = []) {
  return post(SEND_OTP_PATH, { email, type: "sign-in" }, cookies);
}

// Everything a client sees of an answer.
async function answerOf(res: Response) {
  return { status: res.status, body: await res.text(), headers: [...res.headers].sort() };
}

function mailsTo(to: string) {
  return vi.mocked(sendMail).mock.calls.filter(([mail]) => mail.to === to);
}

async function count(key: string): Promise<number | null> {
  const rows = await db.select().from(rateLimit).where(eq(rateLimit.key, key));
  return rows[0]?.count ?? null;
}

async function budget() {
  return { all: await count(KEYS.all), new: await count(KEYS.new) };
}

const inviteCookie = (code: string) => `${INVITE_COOKIE}=${code}`;

async function addInvite(code: string) {
  await db.insert(invite).values({ code, label: "test", maxUses: 5 });
}

async function usesOf(code: string) {
  const [row] = await db.select().from(invite).where(eq(invite.code, code));
  return row?.uses;
}

async function codesFor(email: string) {
  return db
    .select()
    .from(verification)
    .where(eq(verification.identifier, `sign-in-otp-${email}`));
}

async function usersWith(email: string) {
  return db.select().from(user).where(eq(user.email, email));
}

// Both code requests below: the cookie request's own rows count once, as for
// any request that is not admitted, and nothing is mailed, stored or budgeted.
async function expectNotAdmitted(email: string, ip: string) {
  await flushBackground();
  expect(mailsTo(email)).toEqual([]);
  expect(await codesFor(email)).toEqual([]);
  expect(await budget()).toEqual({ all: null, new: null });
  expect(await count((await networkKeys(ip)).hour)).toBe(1);
  const address = await addressKeys(email);
  expect([
    await count(address.minute),
    await count(address.hour),
    await count(address.day),
  ]).toEqual([1, 1, 1]);
}

// The answer to a code request with a cookie that must count as none, next to
// the answer to one with no cookie for a second unknown address.
async function expectSentAsWithoutCookie(cookie: string) {
  const answer = await answerOf(await send("stranger@example.com", [cookie]));
  const ip = lastIp;
  const plain = await answerOf(await send("other-stranger@example.com"));
  expect(plain).toEqual(SENT);
  expect(answer).toEqual(plain);
  await expectNotAdmitted("stranger@example.com", ip);
}

function otpOf(email: string): string | undefined {
  return /\b(\d{6})\b/.exec(mailsTo(email)[0]?.[0].text ?? "")?.[1];
}

// A new address whose code was mailed on the usable cookie FULL.
async function mailedCodeFor(email: string): Promise<string | undefined> {
  expect((await send(email, [inviteCookie(FULL)])).status).toBe(200);
  await flushBackground();
  expect(mailsTo(email)).toHaveLength(1);
  return otpOf(email);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.mocked(sendMail).mockReset();
  vi.mocked(sendMail).mockResolvedValue(undefined);
  await resetDatabase();
  await setSignupMode("invite");
  await db.insert(user).values({ id: "member", name: "", email: MEMBER, emailVerified: true });
});

afterEach(async () => {
  await flushBackground();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a code request with an invite cookie the invite route would not set", () => {
  it("a code request with a NUL in the invite cookie is answered as sent", async () => {
    await expectSentAsWithoutCookie(inviteCookie(NUL));
  });

  it("a code request with a 65-character invite cookie is answered as sent, even when such a code is usable", async () => {
    await addInvite(LONG);
    await expectSentAsWithoutCookie(inviteCookie(LONG));
  });
});

describe("a guest sign-in with an invite cookie the invite route would not set", () => {
  it("a guest sign-in with a NUL in the invite cookie is closed", async () => {
    const plain = await answerOf(await post("/sign-in/anonymous", {}));
    const answer = await answerOf(await post("/sign-in/anonymous", {}, [inviteCookie(NUL)]));
    await flushBackground();

    expect(plain).toEqual(CLOSED);
    expect(answer).toEqual(plain);
    expect((await db.select().from(user)).map((row) => row.email)).toEqual([MEMBER]);
  });

  it("a guest sign-in with a 65-character invite cookie is closed, even when such a code is usable", async () => {
    await addInvite(LONG);
    const plain = await answerOf(await post("/sign-in/anonymous", {}));
    const answer = await answerOf(await post("/sign-in/anonymous", {}, [inviteCookie(LONG)]));
    await flushBackground();

    expect(plain).toEqual(CLOSED);
    expect(answer).toEqual(plain);
    expect((await db.select().from(user)).map((row) => row.email)).toEqual([MEMBER]);
    expect(await usesOf(LONG)).toBe(0);
  });
});

describe("an email sign-up with an invite cookie the invite route would not set", () => {
  it.each([
    ["65 characters", LONG],
    ["a NUL", NUL],
  ])("an email sign-up with %s in the invite cookie is closed", async (_name, code) => {
    await addInvite(LONG);
    await addInvite(FULL);
    const email = "newbie@example.com";
    const control = "control@example.com";
    const otp = await mailedCodeFor(email);
    const controlOtp = await mailedCodeFor(control);

    const answer = await answerOf(
      await post("/sign-in/email-otp", { email, otp }, [inviteCookie(code)]),
    );
    const plain = await answerOf(
      await post("/sign-in/email-otp", { email: control, otp: controlOtp }),
    );
    await flushBackground();

    expect(plain).toEqual(CLOSED);
    expect(answer).toEqual(plain);
    expect(await usersWith(email)).toEqual([]);
    expect(await usersWith(control)).toEqual([]);
    expect(await usesOf(LONG)).toBe(0);
    expect(await usesOf(FULL)).toBe(0);
  });
});

describe("what the schema does not change", () => {
  it("a code request with a 64-character usable invite cookie is mailed once", async () => {
    await addInvite(FULL);
    expect((await send("stranger@example.com", [inviteCookie(FULL)])).status).toBe(200);
    await flushBackground();

    expect(mailsTo("stranger@example.com")).toHaveLength(1);
    expect(await budget()).toEqual({ all: 1, new: 1 });
  });

  it("a guest sign-in with a 64-character usable invite cookie creates the guest and spends one use", async () => {
    await addInvite(FULL);
    const res = await post("/sign-in/anonymous", {}, [inviteCookie(FULL)]);
    await flushBackground();

    expect(res.status).toBe(200);
    const guests = await db.select().from(user).where(eq(user.isAnonymous, true));
    expect(guests.map((row) => row.inviteCode)).toEqual([FULL]);
    expect(await usesOf(FULL)).toBe(1);
  });

  it("a code request with a NUL in the invite cookie is mailed for an address with an account", async () => {
    const res = await send(MEMBER, [inviteCookie(NUL)]);
    await flushBackground();

    expect(res.status).toBe(200);
    expect(mailsTo(MEMBER)).toHaveLength(1);
  });
});
