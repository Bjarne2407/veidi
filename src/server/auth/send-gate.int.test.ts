import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INVITE_COOKIE } from "@/server/access";
import { auth } from "@/server/auth";
import { flushBackground } from "@/server/background";
import { db } from "@/server/db/client";
import { invite, rateLimit, session, user, verification } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { budgetKeys } from "./send-budget";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn() }));

const ORIGIN = "http://localhost:3000";
const T0 = Date.UTC(2026, 9, 1, 12);
const KEYS = budgetKeys(T0);
// Two saved accounts: MEMBER's send is the mailed answer the others are
// compared with, OTHER signs in where a case needs a non-guest session.
const MEMBER = "member@example.com";
const OTHER = "other@example.com";
const STRANGER = "stranger@example.com";

let requests = 0;

// From a network of its own unless `ip` is given, so the network rule stays out.
function post(path: string, body: unknown, cookies: string[] = [], ip?: string) {
  requests += 1;
  const headers: Record<string, string> = {
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": ip ?? `203.0.113.${requests}`,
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

function send(email: string, cookies: string[] = [], ip?: string) {
  return post(SEND_OTP_PATH, { email, type: "sign-in" }, cookies, ip);
}

// Everything a client sees of an answer.
async function answerOf(res: Response) {
  return { status: res.status, body: await res.text(), headers: [...res.headers].sort() };
}

// The answer to a code request that is mailed: MEMBER has an account.
async function mailedAnswer() {
  const answer = await answerOf(await send(MEMBER));
  await flushBackground();
  expect(mailsTo(MEMBER)).toHaveLength(1);
  return answer;
}

function mailsTo(to: string) {
  return vi.mocked(sendMail).mock.calls.filter(([mail]) => mail.to === to);
}

function codesFor(email: string) {
  return db
    .select()
    .from(verification)
    .where(eq(verification.identifier, `sign-in-otp-${email}`));
}

async function count(key: string): Promise<number | null> {
  const rows = await db.select().from(rateLimit).where(eq(rateLimit.key, key));
  return rows[0]?.count ?? null;
}

async function budget() {
  return { all: await count(KEYS.all), new: await count(KEYS.new) };
}

const inviteCookie = (code: string) => `${INVITE_COOKIE}=${code}`;

async function addInvite(code: string, uses = 0) {
  await db.insert(invite).values({ code, label: "test", maxUses: 1, uses });
}

function sessionCookie(res: Response): string {
  const found = res.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith("__Secure-better-auth.session_token="));
  expect(found).toBeDefined();
  return (found ?? "").split(";")[0] ?? "";
}

// The session cookie of OTHER, signed in with a mailed code.
async function signInAsOther(): Promise<string> {
  expect((await send(OTHER)).status).toBe(200);
  await flushBackground();
  const otp = /\b(\d{6})\b/.exec(mailsTo(OTHER)[0]?.[0].text ?? "")?.[1];
  const res = await post("/sign-in/email-otp", { email: OTHER, otp });
  expect(res.status).toBe(200);
  return sessionCookie(res);
}

// The session cookie of a guest who came in on an invite, which is spent by it.
async function signInAsGuest(): Promise<string> {
  await addInvite("guest-invite");
  const res = await post("/sign-in/anonymous", {}, [inviteCookie("guest-invite")]);
  expect(res.status).toBe(200);
  return sessionCookie(res);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.mocked(sendMail).mockReset();
  vi.mocked(sendMail).mockResolvedValue(undefined);
  await resetDatabase();
  await setSignupMode("invite");
  await db.insert(user).values([
    { id: "member", name: "", email: MEMBER, emailVerified: true },
    { id: "other", name: "", email: OTHER, emailVerified: true },
  ]);
});

afterEach(async () => {
  await flushBackground();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a code request that sign-in could not follow, while invite-only", () => {
  const notAdmitted: [string, () => Promise<{ email: string; cookies: string[] }>][] = [
    ["without a cookie or a session", () => Promise.resolve({ email: STRANGER, cookies: [] })],
    [
      "with an invite cookie for a code that doesn't exist",
      () => Promise.resolve({ email: STRANGER, cookies: [inviteCookie("anything")] }),
    ],
    [
      "with an invite cookie for a spent code",
      async () => {
        await addInvite("spent", 1);
        return { email: STRANGER, cookies: [inviteCookie("spent")] };
      },
    ],
    [
      "with the session of another, saved account",
      async () => ({ email: STRANGER, cookies: [await signInAsOther()] }),
    ],
    [
      "for an address that only a guest has",
      async () => {
        await db
          .insert(user)
          .values({ id: "guest", name: "", email: "guest@example.com", isAnonymous: true });
        return { email: "guest@example.com", cookies: [] };
      },
    ],
  ];

  it.each(notAdmitted)(
    "%s is answered like a mailed one, with no mail, no code and no budget count",
    async (_name, setup) => {
      const { email, cookies } = await setup();
      const mailed = await mailedAnswer();
      const before = await budget();

      const answer = await answerOf(await send(email, cookies));
      await flushBackground();

      expect(mailed).toEqual({
        status: 200,
        body: '{"success":true}',
        headers: [["content-type", "application/json"]],
      });
      expect(answer).toEqual(mailed);
      expect(mailsTo(email)).toEqual([]);
      expect(await codesFor(email)).toEqual([]);
      expect(await budget()).toEqual(before);
    },
  );

  it("a session cookie whose session is gone adds no header to either answer", async () => {
    const stale = await signInAsOther();
    await db.delete(session);
    const mailed = await mailedAnswer();
    vi.setSystemTime(T0 + 60_000);

    expect(await answerOf(await send(MEMBER, [stale]))).toEqual(mailed);
    expect(await answerOf(await send(STRANGER, [stale]))).toEqual(mailed);
    await flushBackground();
    expect(mailsTo(STRANGER)).toEqual([]);
  });

  it("leaves an invitee's pending code in place and usable", async () => {
    await addInvite("friend");
    expect((await send(STRANGER, [inviteCookie("friend")])).status).toBe(200);
    await flushBackground();
    const pending = await codesFor(STRANGER);
    expect(pending).toHaveLength(1);

    // Someone else asks for the same address, once the 60 s wait is over.
    vi.setSystemTime(T0 + 60_000);
    expect((await send(STRANGER)).status).toBe(200);
    await flushBackground();

    expect(await codesFor(STRANGER)).toEqual(pending);
    expect(mailsTo(STRANGER)).toHaveLength(1);
    const otp = /\b(\d{6})\b/.exec(mailsTo(STRANGER)[0]?.[0].text ?? "")?.[1];
    const signedIn = await post("/sign-in/email-otp", { email: STRANGER, otp }, [
      inviteCookie("friend"),
    ]);
    expect(signedIn.status).toBe(200);
  });

  it("59 s after another for the same address gets the 429 an admitted one gets and counts for its network", async () => {
    expect((await send(MEMBER, [], "198.51.100.1")).status).toBe(200);
    expect((await send(STRANGER, [], "198.51.100.2")).status).toBe(200);
    vi.setSystemTime(T0 + 59_000);

    const admitted = await answerOf(await send(MEMBER, [], "198.51.100.1"));
    const refused = await answerOf(await send(STRANGER, [], "198.51.100.2"));

    expect(admitted.status).toBe(429);
    expect(admitted.headers).toContainEqual(["x-retry-after", "60"]);
    expect(refused).toEqual(admitted);
    expect(await count((await networkKeys("198.51.100.2")).hour)).toBe(2);
    await flushBackground();
    expect(mailsTo(STRANGER)).toEqual([]);
  });
});

// Better Auth skips its origin and CSRF checks under a test runner
// (skipOriginCheck in its context). These cases switch them on, as deployed.
describe("a code request the send route's CSRF check refuses, while invite-only", () => {
  const EVIL = "https://evil.example";
  const NAVIGATION = { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" };

  beforeEach(async () => {
    (await auth.$context).skipOriginCheck = false;
  });

  afterEach(async () => {
    (await auth.$context).skipOriginCheck = true;
  });

  // With these headers only, and the counters emptied first so no limit answers.
  async function answerTo(email: string, headers: Record<string, string>) {
    await db.delete(rateLimit);
    const res = await auth.handler(
      new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ email, type: "sign-in" }),
      }),
    );
    return answerOf(res);
  }

  it.each([
    ["a foreign origin and no cookie", { origin: EVIL }, "INVALID_ORIGIN"],
    ["a foreign origin and a cookie", { origin: EVIL, cookie: "a=b" }, "INVALID_ORIGIN"],
    ["a cross-site navigation", NAVIGATION, "CROSS_SITE_NAVIGATION_LOGIN_BLOCKED"],
  ])("with %s gets the 403 an account's address gets", async (_name, headers, code) => {
    const known = await answerTo(MEMBER, headers);
    const unknown = await answerTo(STRANGER, headers);
    expect([known.status, (JSON.parse(known.body) as { code: string }).code]).toEqual([403, code]);
    expect(unknown).toEqual(known);
    await flushBackground();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("without an origin or a cookie is answered as sent, like an account's address", async () => {
    const known = await answerTo(MEMBER, {});
    const unknown = await answerTo(STRANGER, {});
    expect([known.status, known.body]).toEqual([200, '{"success":true}']);
    expect(unknown).toEqual(known);
  });
});

describe("a code request that sign-in can follow", () => {
  it("is mailed once with a usable invite cookie", async () => {
    await addInvite("friend");
    expect((await send(STRANGER, [inviteCookie("friend")])).status).toBe(200);
    await flushBackground();
    expect(mailsTo(STRANGER)).toHaveLength(1);
    expect(await codesFor(STRANGER)).toHaveLength(1);
    expect(await budget()).toEqual({ all: 1, new: 1 });
  });

  it("is mailed once with a guest session", async () => {
    const guest = await signInAsGuest();
    expect((await send(STRANGER, [guest])).status).toBe(200);
    await flushBackground();
    expect(mailsTo(STRANGER)).toHaveLength(1);
    expect(await budget()).toEqual({ all: 1, new: 1 });
  });

  it("is mailed once for an address with an account, and counts as one", async () => {
    expect((await send(MEMBER)).status).toBe(200);
    await flushBackground();
    expect(mailsTo(MEMBER)).toHaveLength(1);
    expect(await budget()).toEqual({ all: 1, new: null });
  });

  it("is mailed for an unknown address in public mode", async () => {
    await setSignupMode("public");
    expect((await send(STRANGER)).status).toBe(200);
    await flushBackground();
    expect(mailsTo(STRANGER)).toHaveLength(1);
    expect(await budget()).toEqual({ all: 1, new: 1 });
  });
});

describe("the code mail in the background", () => {
  const soon = () => new Promise((resolve) => setTimeout(resolve, 50));

  it("answers while the mail has not settled, and flushBackground waits for it", async () => {
    let deliver = (): void => undefined;
    vi.mocked(sendMail).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        deliver = resolve;
      }),
    );

    const res = await Promise.race([send(MEMBER), soon().then(soon).then(soon)]);
    // Let a request that still waits for the mail end, whatever the outcome.
    const flushed = vi.fn();
    const flushing = flushBackground().then(flushed);
    await soon();
    const pendingWhenAnswered = flushed.mock.calls.length === 0;
    deliver();
    await flushing;

    expect(res).toBeInstanceOf(Response);
    expect((res as Response).status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(pendingWhenAnswered).toBe(true);
    expect(flushed).toHaveBeenCalledTimes(1);
  });

  it("logs a failed mail with its reason and still answers as sent", async () => {
    const errors = vi.fn();
    vi.spyOn(console, "error").mockImplementation(errors);
    const mailed = await mailedAnswer();
    vi.mocked(sendMail).mockRejectedValueOnce(new Error("Brevo rejected the mail: HTTP 500"));

    const answer = await answerOf(await send(OTHER));
    await flushBackground();

    expect(answer).toEqual(mailed);
    expect(errors.mock.calls).toEqual([
      ["[auth] code mail failed", { reason: "Brevo rejected the mail: HTTP 500" }],
    ]);
  });
});
