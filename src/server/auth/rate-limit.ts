// Code-send limits and the store behind Better Auth's own limiter. Every counter
// is a rate_limit row counted in one atomic statement. Its key is a prefix plus
// an HMAC of the address or of Better Auth's `<ip>|<path>`, so no row names an
// address or a network in plain text.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";
import { env } from "@/server/env";

const SECOND_MS = 1000;

export const SEND_OTP_PATH = "/email-otp/send-verification-otp";
// Per IP, through Better Auth's limiter, and only a burst guard: the send limit
// is per address, below. It stays a custom rule because without one Better Auth
// applies its built-in 3 per 60 s per IP to this path, which blocks shared IPs.
export const SEND_OTP_BURST = { window: 60, max: 60 };

// Each anonymous sign-in creates a user row; this stops guest-row flooding.
export const GUEST_SIGN_IN_PATH = "/sign-in/anonymous";
export const GUEST_SIGN_IN_MAX = 10;
export const GUEST_SIGN_IN_WINDOW_SECONDS = 60 * 60;

// Per address (L2), in the order they are checked.
const ADDRESS_RULES = [
  { counter: "minute", seconds: 60, max: 1 },
  { counter: "hour", seconds: 60 * 60, max: 5 },
  { counter: "day", seconds: 60 * 60 * 24, max: 10 },
] as const;

interface Consumed {
  allowed: boolean;
  // Requests counted in the current window, this one included, refused ones too.
  count: number;
  // When the current window ends, in ms.
  windowEnd: number;
}

// Counts one request against `key`. `lastRequest` holds the end of the current
// window, not its start: a row is in its window while that is later than `now`,
// and the first consume at or after it starts a new window. Windows are fixed
// from their first request, not rolling.
export async function consume(
  key: string,
  max: number,
  windowMs: number,
  now: number,
): Promise<Consumed> {
  const end = now + windowMs;
  const ended = sql`${rateLimit.lastRequest} <= ${now}`;
  const rows = await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: end })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${ended} THEN 1 ELSE ${rateLimit.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${ended} THEN ${end} ELSE ${rateLimit.lastRequest} END`,
      },
    })
    .returning({ count: rateLimit.count, windowEnd: rateLimit.lastRequest });
  const row = rows[0] ?? { count: 1, windowEnd: end };
  return { allowed: row.count <= max, count: row.count, windowEnd: row.windowEnd };
}

const encoder = new TextEncoder();
let derivedKey: CryptoKey | undefined;

// k_rl, derived with HKDF-SHA256 from BETTER_AUTH_SECRET, so there is no second
// secret to set. Rotating the secret changes every key, which resets the
// counters; that is acceptable.
async function counterKey(): Promise<CryptoKey> {
  if (derivedKey) return derivedKey;
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.BETTER_AUTH_SECRET),
    "HKDF",
    false,
    ["deriveKey"],
  );
  derivedKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(),
      info: encoder.encode("veidi:rate-limit:v1"),
    },
    secret,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"],
  );
  return derivedKey;
}

async function hmacHex(value: string): Promise<string> {
  const mac = await crypto.subtle.sign("HMAC", await counterKey(), encoder.encode(value));
  return Array.from(new Uint8Array(mac), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// What an address is counted under: lowercased, and a `+tag` dropped from the
// local part, so plus variants that land in one inbox share one count. Only
// ever hashed into a key: the account and the mail keep the address as typed.
function counterForm(email: string): string {
  const address = email.toLowerCase();
  const at = address.lastIndexOf("@");
  const plus = address.indexOf("+");
  if (plus < 1 || plus > at) return address;
  return address.slice(0, plus) + address.slice(at);
}

// The three rate_limit keys of an address.
export async function addressKeys(
  email: string,
): Promise<Record<(typeof ADDRESS_RULES)[number]["counter"], string>> {
  const hash = await hmacHex(counterForm(email));
  return { minute: `addr-min:${hash}`, hour: `addr-hour:${hash}`, day: `addr-day:${hash}` };
}

// The rate_limit key of one of Better Auth's own `<ip>|<path>` keys.
export async function betterAuthKey(key: string): Promise<string> {
  return `ba:${await hmacHex(key)}`;
}

// Counts one send for this address: 60 s between sends, 5 an hour, 10 a day.
// Each rule is counted only after the one before it let the request through, so
// a refused request counts against nothing it didn't reach. Returns null while
// the send is within the limits, otherwise the refusing rule's window in seconds.
export async function consumeAddressSend(email: string, now: number): Promise<number | null> {
  const keys = await addressKeys(email);
  for (const rule of ADDRESS_RULES) {
    const { allowed } = await consume(keys[rule.counter], rule.max, rule.seconds * SECOND_MS, now);
    if (!allowed) return rule.seconds;
  }
  return null;
}

// The answer Better Auth's limiter gives (rateLimitResponse in its
// rate-limiter/index.mjs), so a refusal by Veidi's rules looks the same.
export function tooManyRequests(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ message: "Too many requests. Please try again later." }), {
    status: 429,
    statusText: "Too Many Requests",
    headers: { "Content-Type": "application/json", "X-Retry-After": String(retryAfterSeconds) },
  });
}

// Better Auth's limiter on the same rows (`rateLimit.customStorage`). With it
// set, Better Auth's database store and its own pruning no longer run. Its
// `rule.window` is in seconds.
export const rateLimitStorage = {
  async consume(key: string, rule: { window: number; max: number }) {
    const now = Date.now();
    const { allowed, windowEnd } = await consume(
      await betterAuthKey(key),
      rule.max,
      rule.window * SECOND_MS,
      now,
    );
    return { allowed, retryAfter: allowed ? null : Math.ceil((windowEnd - now) / SECOND_MS) };
  },
};
