// The proof of work a code request needs above the network threshold (L4).
// Pure: the HMAC key (k_pow), the address and the time come in. A challenge is
// `<payload>.<signature>`: the payload is base64url of the JSON
// {id, bind, difficulty, exp}, the signature base64url of HMAC-SHA256 over the
// payload's characters. The client answers `<challenge>.<nonce>` in a header,
// and that text is the solution when its SHA-256 starts with `difficulty` zero
// bits. Nothing is stored here: single use is the caller's `pow-used:` row.
import * as z from "zod";

export const POW_HEADER = "x-veidi-pow";
// 2^17 hashes on average. The client asks Web Crypto's `digest` for 512 at a
// time in a Worker; that is an estimated 1 to 2 s on a mid-range phone.
export const POW_DIFFICULTY = 17;
export const POW_TTL_MS = 5 * 60 * 1000;

const MAX_HEADER_LENGTH = 512;
const BASE64URL = /^[\w-]+$/;
const HEADER = /^([\w-]+)\.([\w-]+)\.[\w-]+$/;
const encoder = new TextEncoder();

const payloadSchema = z
  .string()
  .transform((text, ctx): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      ctx.addIssue({ code: "custom", message: "not JSON" });
      return z.NEVER;
    }
  })
  .pipe(
    z.strictObject({
      id: z.uuid(),
      bind: z.string().regex(BASE64URL),
      difficulty: z.int().min(0).max(256),
      exp: z.int().positive(),
    }),
  );

function toBase64Url(bytes: ArrayBuffer): string {
  const text = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// Null for text that is not base64url.
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!BASE64URL.test(text) || text.length % 4 === 1) return null;
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// What ties a challenge to one address. Keyed with k_pow and salted with the
// id, so it is no pseudonym of the address: the payload is readable by anyone.
function bound(id: string, email: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(`${id}|${email.toLowerCase()}`);
}

export function leadingZeroBits(digest: Uint8Array): number {
  let bits = 0;
  for (const byte of digest) {
    if (byte !== 0) return bits + Math.clz32(byte) - 24;
    bits += 8;
  }
  return bits;
}

export async function issueChallenge(key: CryptoKey, email: string, now: number): Promise<string> {
  const id = crypto.randomUUID();
  const bind = toBase64Url(await crypto.subtle.sign("HMAC", key, bound(id, email)));
  const fields = { id, bind, difficulty: POW_DIFFICULTY, exp: now + POW_TTL_MS };
  const payload = toBase64Url(encoder.encode(JSON.stringify(fields)).buffer);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toBase64Url(signature)}`;
}

// The payload of a `<payload>.<signature>.<nonce>` header whose signature is
// ours, or null.
async function signedFields(key: CryptoKey, header: string) {
  const [, payload, signature] = HEADER.exec(header) ?? [];
  if (payload === undefined || signature === undefined) return null;
  const payloadBytes = fromBase64Url(payload);
  const signatureBytes = fromBase64Url(signature);
  if (!payloadBytes || !signatureBytes) return null;
  const ours = await crypto.subtle.verify("HMAC", key, signatureBytes, encoder.encode(payload));
  if (!ours) return null;
  const parsed = payloadSchema.safeParse(new TextDecoder().decode(payloadBytes));
  return parsed.success ? parsed.data : null;
}

// The challenge's id and expiry when `header` solves a challenge of ours for
// this address that has not expired, else null. The header is untrusted:
// anything missing or malformed is null, never a throw, and the signature is
// checked (in constant time, by `verify`) before the payload is parsed.
export async function verifySolution(
  key: CryptoKey,
  header: string | null,
  email: string,
  now: number,
): Promise<{ id: string; exp: number } | null> {
  if (header === null || header.length > MAX_HEADER_LENGTH) return null;
  const fields = await signedFields(key, header);
  if (!fields || now >= fields.exp) return null;
  const { id, bind, difficulty, exp } = fields;
  const bindBytes = fromBase64Url(bind);
  if (!bindBytes) return null;
  if (!(await crypto.subtle.verify("HMAC", key, bindBytes, bound(id, email)))) return null;

  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(header));
  return leadingZeroBits(new Uint8Array(digest)) >= difficulty ? { id, exp } : null;
}
