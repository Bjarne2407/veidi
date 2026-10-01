// Code-send limits and the store behind Better Auth's own limiter. Every counter
// is a rate_limit row counted in one atomic statement. Its key is a prefix plus
// an HMAC of the address, the network or Better Auth's `<ip>|<path>`, so no row
// names an address or a network in plain text.
import { APIError } from "better-auth/api";
import { eq, sql } from "drizzle-orm";

import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";
import { env } from "@/server/env";

import { issueChallenge, POW_HEADER, verifySolution } from "./proof-of-work";
import { budgetAllKey } from "./send-budget";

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

// Per network (L4): this many sends an hour go through as they are, more only
// with a proof of work, and none above the day's maximum.
const NETWORK_HOUR_FREE = 10;
const NETWORK_DAY_MAX = 100;
const HOUR_MS = 60 * 60 * SECOND_MS;
// Half of the day's 270 code mails (L3). Once more than that are counted,
// every send needs a proof of work, whatever its network.
const BUDGET_FREE = 135;

// The database or a transaction on it.
type Executor = Pick<typeof db, "insert" | "select" | "update">;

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
  executor: Executor = db,
): Promise<Consumed> {
  const end = now + windowMs;
  const ended = sql`${rateLimit.lastRequest} <= ${now}`;
  const rows = await executor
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
// k_rl keys the counters, k_pow signs the proof-of-work challenges.
const COUNTER_KEY = "veidi:rate-limit:v1";
const PROOF_KEY = "veidi:proof-of-work:v1";
const derivedKeys = new Map<string, CryptoKey>();

// An HMAC key derived with HKDF-SHA256 from BETTER_AUTH_SECRET, one per info
// string, so there is no second secret to set. Rotating the secret changes
// every key, which resets the counters and voids the open challenges; that is
// acceptable.
async function derivedKey(info: string): Promise<CryptoKey> {
  const cached = derivedKeys.get(info);
  if (cached) return cached;
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.BETTER_AUTH_SECRET),
    "HKDF",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: encoder.encode(info) },
    secret,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign", "verify"],
  );
  derivedKeys.set(info, key);
  return key;
}

async function hmacHex(value: string): Promise<string> {
  const mac = await crypto.subtle.sign(
    "HMAC",
    await derivedKey(COUNTER_KEY),
    encoder.encode(value),
  );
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

const FULL_IPV6 = /^([0-9a-f]{1,4}:){7}[0-9a-f]{1,4}$/i;
// The first 96 bits of an IPv4-mapped IPv6 address, as hex digits.
const IPV4_MAPPED = "00000000000000000000ffff";

// The 32 bits of a dotted IPv4 address, or null.
function ipv4Number(text: string): number | null {
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text)?.slice(1) ?? [];
  const bytes = parts.map(Number);
  if (bytes.length !== 4 || bytes.some((byte) => byte > 255)) return null;
  return bytes.reduce((bits, byte) => bits * 256 + byte, 0);
}

function dotted(bits: number): string {
  return [bits >>> 24, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255].join(".");
}

// The 128 bits of an IPv6 address as 32 hex digits, whatever its spelling:
// compressed with `::`, with leading zeros, or ending in a dotted IPv4 address.
function ipv6Hex(text: string): string | null {
  const cut = text.lastIndexOf(":") + 1;
  const v4 = ipv4Number(text.slice(cut));
  const tail = v4 === null ? "" : `${(v4 >>> 16).toString(16)}:${(v4 & 0xffff).toString(16)}`;
  const address = v4 === null ? text : text.slice(0, cut) + tail;
  // `::` stands for the groups that are not written, at least one.
  const written = address.split(":").filter(Boolean).length;
  const zeros = Array<string>(Math.max(8 - written, 1))
    .fill("0")
    .join(":");
  const full = address.replace("::", (_gap, at: number) => {
    return `${at === 0 ? "" : ":"}${zeros}${at + 2 === address.length ? "" : ":"}`;
  });
  if (!FULL_IPV6.test(full)) return null;
  const groups = full.split(":").map((group) => group.padStart(4, "0"));
  return groups.join("").toLowerCase();
}

// What a client address is counted under, in one text form per network: an
// IPv4 address as it is, an IPv6 address as its /56. The address is parsed to
// its bits first, so every spelling of it gives one network, and an
// IPv4-mapped `::ffff:a.b.c.d` is that IPv4 address. Null when it is neither.
function network(ip: string): string | null {
  const v4 = ipv4Number(ip);
  if (v4 !== null) return dotted(v4);
  const hex = ipv6Hex(ip);
  if (hex === null) return null;
  if (hex.startsWith(IPV4_MAPPED)) return dotted(Number.parseInt(hex.slice(-8), 16));
  return `${hex.slice(0, 14)}/56`;
}

// The two rate_limit keys of the network behind `ip`, the request's
// `cf-connecting-ip`: the one header Cloudflare sets, never `x-forwarded-for`.
// A request without it (or with something that is no address) counts with all
// such requests.
export async function networkKeys(ip: string | null): Promise<{ hour: string; day: string }> {
  const counted = ip === null ? null : network(ip.trim());
  const suffix = counted === null ? "unknown" : await hmacHex(counted);
  return { hour: `net-hour:${suffix}`, day: `net-day:${suffix}` };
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

// Marks a solved challenge as used, in a row that lasts until the challenge
// expires. False when it was used before: one statement, so of two requests
// with one solution exactly one wins.
async function markUsed(executor: Executor, solved: { id: string; exp: number }) {
  const inserted = await executor
    .insert(rateLimit)
    .values({
      id: crypto.randomUUID(),
      key: `pow-used:${solved.id}`,
      count: 1,
      lastRequest: solved.exp,
    })
    .onConflictDoNothing({ target: rateLimit.key });
  return inserted.rowCount === 1;
}

async function budgetCount(executor: Executor, now: number): Promise<number> {
  const rows = await executor
    .select({ count: rateLimit.count })
    .from(rateLimit)
    .where(eq(rateLimit.key, budgetAllKey(now)));
  return rows[0]?.count ?? 0;
}

// Counts one send for the request's network (L4), before the address counters,
// so a sender past the network cap can't use up a stranger's address count.
// Returns null when the send may go on, or the limiter's 429 when the network's
// day is full, with the seconds until that window ends. Throws a 403
// POW_REQUIRED with a fresh challenge when the send needs a proof of work and
// brought none that counts: none, a malformed or expired one, or a used one.
// The header's solution is checked first. The hour count is then taken in one
// atomic step and its result decides, so parallel requests can't all see a
// count under the threshold. A request that is answered with a challenge is
// taken off the hour count in the same transaction: it counts against nothing.
export async function consumeNetworkSend(
  headers: Headers | undefined,
  email: string,
  now: number,
): Promise<Response | null> {
  const proofKey = await derivedKey(PROOF_KEY);
  const solved = await verifySolution(proofKey, headers?.get(POW_HEADER) ?? null, email, now);
  const keys = await networkKeys(headers?.get("cf-connecting-ip") ?? null);
  const day = await db.transaction(async (tx) => {
    const hour = await consume(keys.hour, NETWORK_HOUR_FREE, HOUR_MS, now, tx);
    const proofNeeded = !hour.allowed || (await budgetCount(tx, now)) > BUDGET_FREE;
    if (proofNeeded && !(solved && (await markUsed(tx, solved)))) {
      await tx
        .update(rateLimit)
        .set({ count: sql`${rateLimit.count} - 1` })
        .where(eq(rateLimit.key, keys.hour));
      return null;
    }
    return consume(keys.day, NETWORK_DAY_MAX, 24 * HOUR_MS, now, tx);
  });
  if (!day) {
    // The auth error shape plus the challenge the client solves and sends back.
    throw new APIError("FORBIDDEN", {
      code: "POW_REQUIRED",
      message: "Proof of work required",
      challenge: await issueChallenge(proofKey, email, now),
    });
  }
  return day.allowed ? null : tooManyRequests(Math.ceil((day.windowEnd - now) / SECOND_MS));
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
