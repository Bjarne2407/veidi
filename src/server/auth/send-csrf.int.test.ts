import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { rateLimit, user, verification } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { addressKeys, betterAuthKey, networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn() }));

// The app's own origin: the one Better Auth trusts with the checks on.
const ORIGIN = new URL(env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;
const T0 = Date.UTC(2026, 9, 1, 12);
const IP = "203.0.113.9";
const MEMBER = "member@example.com";
const STRANGER = "stranger@example.com";
const EVIL = "https://evil.example";

const INVALID_ORIGIN = '{"message":"Invalid origin","code":"INVALID_ORIGIN"}';
const NAVIGATION_BODY =
  '{"message":"Cross-site navigation login blocked. This request appears to be a CSRF attack.","code":"CROSS_SITE_NAVIGATION_LOGIN_BLOCKED"}';
const NULL_ORIGIN = '{"message":"Missing or null Origin","code":"MISSING_OR_NULL_ORIGIN"}';
const JSON_ONLY = [["content-type", "application/json"]];

function send(email: string, headers: Record<string, string>, type = "sign-in") {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": IP, ...headers },
      body: JSON.stringify({ email, type }),
    }),
  );
}

// Everything a client sees of an answer.
async function answerOf(res: Response) {
  return { status: res.status, body: await res.text(), headers: [...res.headers].sort() };
}

// The whole of rate_limit as sorted [key, count] pairs.
async function rows() {
  const all = await db.select().from(rateLimit);
  return all.map((row): [string, number] => [row.key, row.count]).sort();
}

async function onlyBurstRow(): Promise<[string, number][]> {
  return [[await betterAuthKey(`${IP}|${SEND_OTP_PATH}`), 1]];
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

describe("a code request the send route's CSRF check refuses", () => {
  const refusals: [string, Record<string, string>, string][] = [
    ["a foreign origin (R1)", { origin: EVIL }, INVALID_ORIGIN],
    ["a foreign referer and no origin (R2)", { referer: `${EVIL}/x` }, INVALID_ORIGIN],
    [
      "a cross-site navigation (R3)",
      { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" },
      NAVIGATION_BODY,
    ],
  ];
  const targets: [string, string, "invite" | "public"][] = [
    ["an account's address in invite mode (T1)", MEMBER, "invite"],
    ["an unknown address in public mode (T2)", STRANGER, "public"],
    ["an unknown address in invite mode (T3)", STRANGER, "invite"],
  ];
  const pairs = refusals.flatMap(([refusal, headers, body]) =>
    targets.map(([target, email, mode]) => ({
      name: `${refusal} for ${target}`,
      headers,
      body,
      email,
      mode,
    })),
  );

  it.each(pairs)(
    "a refused request leaves no counter and no budget row: $name",
    async ({ headers, body, email, mode }) => {
      await setSignupMode(mode);

      const answer = await answerOf(await send(email, headers));
      await flushBackground();

      expect(answer).toEqual({ status: 403, body, headers: JSON_ONLY });
      expect(await rows()).toEqual(await onlyBurstRow());
      expect(await db.select().from(verification)).toEqual([]);
      expect(sendMail).not.toHaveBeenCalled();
    },
  );

  it("a request with a null origin is refused before it counts", async () => {
    const answer = await answerOf(await send(MEMBER, { origin: "null" }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: NULL_ORIGIN, headers: JSON_ONLY });
    expect(await rows()).toEqual(await onlyBurstRow());
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("a code request around the moved CSRF check", () => {
  it("with a cookie and a foreign origin gets the 403 and counts only for the burst guard", async () => {
    const answer = await answerOf(await send(MEMBER, { origin: EVIL, cookie: "a=b" }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
    expect(await rows()).toEqual(await onlyBurstRow());
  });

  it("with another type and a foreign origin still gets the 400 for the type", async () => {
    const answer = await answerOf(await send(MEMBER, { origin: EVIL }, "email-verification"));
    await flushBackground();

    expect(answer).toEqual({
      status: 400,
      body: '{"message":"Invalid OTP type"}',
      headers: JSON_ONLY,
    });
    expect(await rows()).toEqual(await onlyBurstRow());
  });

  it("with an invalid email and a foreign origin gets the 403 and counts only for the burst guard", async () => {
    const answer = await answerOf(await send("not-an-email", { origin: EVIL }));
    await flushBackground();

    expect(answer).toEqual({ status: 403, body: INVALID_ORIGIN, headers: JSON_ONLY });
    expect(await rows()).toEqual(await onlyBurstRow());
  });

  it("from the app's own origin is mailed once and counted by every layer", async () => {
    const answer = await answerOf(await send(MEMBER, { origin: ORIGIN }));
    await flushBackground();

    expect(answer).toEqual({ status: 200, body: '{"success":true}', headers: JSON_ONLY });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const network = await networkKeys(IP);
    const address = await addressKeys(MEMBER);
    const day = budgetKeys(T0);
    expect(await rows()).toEqual(
      [
        ...(await onlyBurstRow()),
        [network.hour, 1],
        [network.day, 1],
        [address.minute, 1],
        [address.hour, 1],
        [address.day, 1],
        [day.all, 1],
      ].sort(),
    );
  });
});
