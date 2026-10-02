import { createHash } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import {
  issueChallenge,
  leadingZeroBits,
  POW_DIFFICULTY,
  POW_TTL_MS,
  verifySolution,
} from "./proof-of-work";

const encoder = new TextEncoder();
const T0 = Date.UTC(2026, 9, 1, 12);
const A = "a@example.com";

// The shared known-answer vector: the client's test (src/client/proof-of-work.test.ts)
// holds the same four values. The challenge is signed with testKey() for A.
const VECTOR = {
  challenge:
    "eyJpZCI6IjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMSIsImJpbmQiOiJFTnRaZWc5bTlLUnlTcEl0VHlydkVLMEpCUVNpSHhQY0lPWUYyM2R0TGFzIiwiZGlmZmljdWx0eSI6MTUsImV4cCI6MTc5MDg1NjMwMDAwMH0.gp__UOsHfBbfkEZodiJnYXu7E4iNlWuUMLmHTLqDfyA",
  nonce: "16889",
  difficulty: 15,
  digest: "0001c8ab405d0ad4b077dc6c34a67e607a477c7b61312ac3e51444a06dabd283",
};
const VECTOR_ID = "00000000-0000-4000-8000-000000000001";
const VECTOR_EXP = T0 + POW_TTL_MS;
// A nonce for the vector's challenge whose digest starts with 14 zero bits, not 15.
const VECTOR_NONCE_ONE_BIT_SHORT = "16200";
// For payloads the test signs itself: a proof is checked against its payload's difficulty.
const LOW_DIFFICULTY = 4;
// A solve is about 2^17 hashes with an unbounded tail. The default 5 s is the
// runner's speed, not the test's subject.
const SOLVE_TIMEOUT_MS = 60_000;

function testKey(secret = "proof-of-work-test-key-32-bytes!") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function sha256(text: string) {
  return createHash("sha256").update(text).digest();
}

// Counted by the test itself, not with the code under test.
function zeroBits(digest: Uint8Array): number {
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// The first nonce that solves the challenge. With `length`, the nonce is padded
// with zeros so that the whole header has that many characters.
function solve(challenge: string, length = 0, difficulty = POW_DIFFICULTY): string {
  for (let n = 0; ; n++) {
    const nonce = String(n).padStart(length - challenge.length - 1, "0");
    const start = sha256(`${challenge}.${nonce}`).subarray(0, 4);
    if (zeroBits(start) >= difficulty) return nonce;
  }
}

// Of ASCII text or of bytes.
function base64Url(value: string | ArrayBuffer) {
  const text = typeof value === "string" ? value : String.fromCharCode(...new Uint8Array(value));
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// A challenge around any payload text, correctly signed.
async function signed(key: CryptoKey, payloadText: string) {
  const payload = base64Url(payloadText);
  return `${payload}.${base64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)))}`;
}

function payloadOf(challenge: string) {
  const text = atob(challenge.split(".")[0]!.replaceAll("-", "+").replaceAll("_", "/"));
  return { text, fields: JSON.parse(text) as Record<string, unknown> };
}

async function solved(key: CryptoKey, email = A, now = T0) {
  const challenge = await issueChallenge(key, email, now);
  return `${challenge}.${solve(challenge)}`;
}

describe("leadingZeroBits", () => {
  it("counts the zero bits before the first set bit", () => {
    expect(leadingZeroBits(Uint8Array.of(0x80, 0))).toBe(0);
    expect(leadingZeroBits(Uint8Array.of(0, 0x01, 0xff))).toBe(15);
    expect(leadingZeroBits(Uint8Array.of(0, 0, 0x20))).toBe(18);
    expect(leadingZeroBits(Uint8Array.of(0, 0))).toBe(16);
  });
});

describe("the known-answer vector", () => {
  it("hashes challenge.nonce to the digest, which starts with the difficulty's zero bits", () => {
    const digest = sha256(`${VECTOR.challenge}.${VECTOR.nonce}`);
    expect(digest.toString("hex")).toBe(VECTOR.digest);
    expect(zeroBits(digest)).toBe(VECTOR.difficulty);
    expect(leadingZeroBits(digest)).toBe(VECTOR.difficulty);
    expect(payloadOf(VECTOR.challenge).fields).toMatchObject({
      id: VECTOR_ID,
      difficulty: VECTOR.difficulty,
      exp: VECTOR_EXP,
    });
  });

  it("is accepted as a solution 1 ms before its expiry", async () => {
    const header = `${VECTOR.challenge}.${VECTOR.nonce}`;
    expect(await verifySolution(await testKey(), header, A, VECTOR_EXP - 1)).toEqual({
      id: VECTOR_ID,
      exp: VECTOR_EXP,
    });
  });

  it("is refused with a nonce whose digest is one zero bit short", async () => {
    const header = `${VECTOR.challenge}.${VECTOR_NONCE_ONE_BIT_SHORT}`;
    expect(zeroBits(sha256(header))).toBe(VECTOR.difficulty - 1);
    const key = await testKey();
    expect(await verifySolution(key, header, A, VECTOR_EXP - 1)).toBeNull();
    const enough = `${VECTOR.challenge}.${VECTOR.nonce}`;
    expect(await verifySolution(key, enough, A, VECTOR_EXP - 1)).not.toBeNull();
  });
});

describe("a challenge", () => {
  it("is base64url JSON of id, bind, difficulty and exp, plus a signature, expiring 5 minutes on", async () => {
    const challenge = await issueChallenge(await testKey(), A, T0);
    expect(challenge).toMatch(/^[\w-]+\.[\w-]{43}$/);
    const { fields } = payloadOf(challenge);
    expect(Object.keys(fields)).toEqual(["id", "bind", "difficulty", "exp"]);
    expect(fields).toMatchObject({ difficulty: POW_DIFFICULTY, exp: T0 + 5 * 60 * 1000 });
    // Room for a nonce inside the 512 characters a header may have.
    expect(challenge.length).toBeLessThan(300);
  });

  it("is new each time: two for one address share neither id nor bind", async () => {
    const key = await testKey();
    const first = payloadOf(await issueChallenge(key, A, T0)).fields;
    const second = payloadOf(await issueChallenge(key, A, T0)).fields;
    expect(first.id).not.toBe(second.id);
    expect(first.bind).not.toBe(second.bind);
  });

  it("does not contain the address, in the payload or its encoded form", async () => {
    const email = "someone.particular@example.com";
    const challenge = await issueChallenge(await testKey(), email, T0);
    for (const text of [challenge, payloadOf(challenge).text]) {
      expect(text).not.toMatch(/someone|particular|example/);
      expect(text).not.toContain(base64Url(email).slice(0, 12));
    }
  });
});

describe("a solution", { timeout: SOLVE_TIMEOUT_MS }, () => {
  // verifySolution is pure and stores nothing, so one solved challenge serves these tests.
  let key: CryptoKey;
  let header: string;
  beforeAll(async () => {
    key = await testKey();
    header = await solved(key);
  }, SOLVE_TIMEOUT_MS);

  it("is accepted with its challenge's id and expiry, also for another spelling of the address", async () => {
    const { fields } = payloadOf(header);
    expect(await verifySolution(key, header, A, T0)).toEqual({ id: fields.id, exp: fields.exp });
    expect(await verifySolution(key, header, "A@Example.com", T0)).not.toBeNull();
  });

  it("is accepted 1 ms before the expiry and refused exactly 5 minutes and 5 minutes and 1 ms after the issue", async () => {
    expect(await verifySolution(key, header, A, T0 + POW_TTL_MS - 1)).not.toBeNull();
    expect(await verifySolution(key, header, A, T0 + POW_TTL_MS)).toBeNull();
    expect(await verifySolution(key, header, A, T0 + POW_TTL_MS + 1)).toBeNull();
  });

  it("is refused for another address", async () => {
    expect(await verifySolution(key, header, A, T0)).not.toBeNull();
    expect(await verifySolution(key, header, "b@example.com", T0)).toBeNull();
  });

  it("is refused when the payload was changed under the old signature", async () => {
    const challenge = header.slice(0, header.lastIndexOf("."));
    const [, signature] = challenge.split(".");
    const later = { ...payloadOf(challenge).fields, exp: T0 + 2 * POW_TTL_MS };
    const changed = `${base64Url(JSON.stringify(later))}.${signature}`;
    expect(await verifySolution(key, `${changed}.${solve(changed)}`, A, T0)).toBeNull();
    expect(await verifySolution(key, header, A, T0)).not.toBeNull();
  });

  it("is refused with a wrong signature and with one made with another key", async () => {
    const [payload, signature, nonce] = header.split(".");
    const flipped = (signature!.startsWith("A") ? "B" : "A") + signature!.slice(1);
    expect(await verifySolution(key, `${payload}.${signature}.${nonce}`, A, T0)).not.toBeNull();
    expect(await verifySolution(key, `${payload}.${flipped}.${nonce}`, A, T0)).toBeNull();
    const other = await testKey("another-proof-of-work-key-32-byt");
    expect(await verifySolution(other, header, A, T0)).toBeNull();
  });

  it("is refused without throwing when a correctly signed payload is not JSON or has the wrong shape", async () => {
    const issued = payloadOf(await issueChallenge(key, A, T0)).fields;
    const good = { ...issued, difficulty: LOW_DIFFICULTY };
    const proof = (challenge: string) => `${challenge}.${solve(challenge, 0, LOW_DIFFICULTY)}`;
    const payloads = [
      "not json",
      "{",
      "null",
      "[]",
      JSON.stringify({ ...good, difficulty: "0" }),
      JSON.stringify({ ...good, difficulty: -1 }),
      JSON.stringify({ ...good, exp: "never" }),
      JSON.stringify({ ...good, bind: undefined }),
      JSON.stringify({ ...good, bind: "*" }),
      JSON.stringify({ ...good, id: 7 }),
      JSON.stringify({ ...good, extra: true }),
    ];
    for (const text of payloads) {
      const challenge = await signed(key, text);
      expect(await verifySolution(key, proof(challenge), A, T0), text).toBeNull();
    }
    // The same route accepts a well-formed payload, so the refusals above are about the shape.
    const challenge = await signed(key, JSON.stringify(good));
    expect(await verifySolution(key, proof(challenge), A, T0)).not.toBeNull();
  });

  it("is refused without throwing when the header is missing, malformed or over 512 characters", async () => {
    const [payload, signature, nonce] = header.split(".");
    const headers = [
      null,
      "",
      "no-dot",
      `${payload}.${signature}`,
      `${payload}.${signature}.`,
      `${payload}.${signature}.${nonce}.${nonce}`,
      `${payload}.${signature}.no base64url!`,
      `%%%.${signature}.${nonce}`,
      `${payload}.%%%.${nonce}`,
      `${payload}.${signature}A.${nonce}`,
      "a.b.c",
    ];
    for (const value of headers)
      expect(await verifySolution(key, value, A, T0), value ?? "").toBeNull();

    const challenge = header.slice(0, header.lastIndexOf("."));
    const longest = `${challenge}.${solve(challenge, 512)}`;
    expect(longest).toHaveLength(512);
    expect(await verifySolution(key, longest, A, T0)).not.toBeNull();
    // Valid apart from its length.
    const tooLong = `${challenge}.${solve(challenge, 513)}`;
    expect(tooLong).toHaveLength(513);
    expect(await verifySolution(key, tooLong, A, T0)).toBeNull();
  });
});
