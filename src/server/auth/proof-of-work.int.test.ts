import { createHash } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { runScheduledRetention } from "@/server/retention";
import { resetDatabase } from "@/test/db";

import { POW_HEADER, POW_TTL_MS } from "./proof-of-work";
import { addressKeys, networkKeys, SEND_OTP_PATH } from "./rate-limit";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const HOUR = 60 * 60 * 1000;
const T0 = Date.UTC(2026, 9, 1, 12);
const IP = "203.0.113.20";
const A = "a@example.com";
// A solve is about 2^17 hashes with an unbounded tail. The default 5 s is the
// runner's speed, not the test's subject.
const SOLVE_TIMEOUT_MS = 60_000;

function at(sinceT0: number) {
  vi.setSystemTime(T0 + sinceT0);
}

function send(email: string, solution?: string) {
  const pow: Record<string, string> = solution === undefined ? {} : { [POW_HEADER]: solution };
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${SEND_OTP_PATH}`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": IP,
        ...pow,
      },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
}

// The challenge of a 403 POW_REQUIRED answer.
async function challengeOf(pending: Promise<Response>): Promise<string> {
  const res = await pending;
  const body = (await res.json()) as { code?: string; challenge?: string };
  expect([res.status, body.code]).toEqual([403, "POW_REQUIRED"]);
  expect(body.challenge).toEqual(expect.any(String));
  return body.challenge!;
}

function fieldsOf(challenge: string) {
  const text = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
  return JSON.parse(text) as { id: string; bind: string; difficulty: number; exp: number };
}

function zeroBits(digest: Uint8Array): number {
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// `<challenge>.<nonce>` with the first nonce that solves it.
function solve(challenge: string): string {
  const { difficulty } = fieldsOf(challenge);
  for (let nonce = 0; ; nonce++) {
    const header = `${challenge}.${nonce}`;
    const start = createHash("sha256").update(header).digest().subarray(0, 4);
    if (zeroBits(start) >= difficulty) return header;
  }
}

async function countOf(key: string) {
  const rows = await db.select().from(rateLimit).where(eq(rateLimit.key, key));
  return rows[0]?.count ?? 0;
}

async function hourCount() {
  return countOf((await networkKeys(IP)).hour);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  await resetDatabase();
  await setSignupMode("public");
  vi.mocked(sendMail).mockClear();
  // The network has had its ten sends of this hour: the next one needs a proof.
  const { hour } = await networkKeys(IP);
  await db.insert(rateLimit).values({ id: "seed", key: hour, count: 10, lastRequest: T0 + HOUR });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a solved challenge on a code request", { timeout: SOLVE_TIMEOUT_MS }, () => {
  it("is accepted once and refused the second time, which leaves the network and address counts unchanged", async () => {
    const solution = solve(await challengeOf(send(A)));
    expect(await hourCount()).toBe(10);
    expect((await send(A, solution)).status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(await hourCount()).toBe(11);

    const fresh = await challengeOf(send(A, solution));
    expect(fresh).not.toBe(solution.slice(0, solution.lastIndexOf(".")));
    expect(await hourCount()).toBe(11);
    expect(await countOf((await addressKeys(A)).minute)).toBe(1);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("is accepted for exactly one of two parallel requests; the other gets a fresh challenge and the hour count rises by one", async () => {
    const challenge = await challengeOf(send(A));
    const solution = solve(challenge);
    const before = await hourCount();
    const answers = await Promise.all([send(A, solution), send(A, solution)]);
    expect(answers.map((res) => res.status).sort()).toEqual([200, 403]);
    const refused = answers.find((res) => res.status === 403)!;
    expect(await challengeOf(Promise.resolve(refused))).not.toBe(challenge);
    expect(await hourCount()).toBe(before + 1);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("is refused for another address than the one its challenge was issued for", async () => {
    const solution = solve(await challengeOf(send(A)));
    await challengeOf(send("b@example.com", solution));
    expect(await hourCount()).toBe(10);
    expect((await send(A, solution)).status).toBe(200);
  });

  it("is accepted 1 ms before the challenge expires and refused at the expiry", async () => {
    const early = solve(await challengeOf(send(A)));
    const late = solve(await challengeOf(send("b@example.com")));
    at(POW_TTL_MS - 1);
    expect((await send(A, early)).status).toBe(200);
    at(POW_TTL_MS);
    await challengeOf(send("b@example.com", late));
  });

  it("writes a pow-used row that lasts until the expiry: a prune 1 ms before it keeps the row and the solution stays refused", async () => {
    const challenge = await challengeOf(send(A));
    const { id, exp } = fieldsOf(challenge);
    expect(exp).toBe(T0 + POW_TTL_MS);
    const solution = solve(challenge);
    expect((await send(A, solution)).status).toBe(200);

    const used = () =>
      db
        .select()
        .from(rateLimit)
        .where(eq(rateLimit.key, `pow-used:${id}`));
    expect(await used()).toMatchObject([{ count: 1, lastRequest: exp }]);
    await runScheduledRetention(db, exp - 1);
    expect(await used()).toHaveLength(1);
    at(POW_TTL_MS - 1);
    await challengeOf(send(A, solution));
    expect(await hourCount()).toBe(11);
  });

  it("gets a challenge whose payload holds neither the address nor its counter key", async () => {
    const email = "someone.particular@example.com";
    const challenge = await challengeOf(send(email));
    const payload = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
    const suffix = (await addressKeys(email)).hour.split(":")[1]!;
    expect(suffix).toMatch(/^[0-9a-f]{64}$/);
    const bytes = suffix.match(/../g)!.map((pair) => Number.parseInt(pair, 16));
    const suffixBase64Url = btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    for (const text of [challenge, payload]) {
      expect(text).not.toMatch(/someone|particular|example/);
      expect(text).not.toContain(suffix);
      expect(text).not.toContain(suffixBase64Url);
    }
  });
});
