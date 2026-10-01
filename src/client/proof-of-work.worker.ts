// The proof-of-work search, and the Worker that runs it off the main thread.
// src/client/proof-of-work.ts starts this file as a module Worker, posts one
// request and ends the worker after the answer: the nonce, or null when the
// search failed. It also imports findNonce from here for the main-thread
// fallback. This file must not import that module back: Turbopack (Next
// 16.3.8) hangs or panics on a Worker entry that imports the module that
// starts it, and the Worker's bundle stays free of Zod this way.

// Hashes asked of Web Crypto at once; the main thread yields after each batch.
const BATCH = 512;
// Where the search gives up: 16 times the average of the hardest challenge the
// server sends today (2^17 hashes), so a solvable one practically never fails.
const MAX_HASHES = 2 ** 21;

const encoder = new TextEncoder();

export function leadingZeroBits(digest: Uint8Array): number {
  let bits = 0;
  for (const byte of digest) {
    if (byte !== 0) return bits + Math.clz32(byte) - 24;
    bits += 8;
  }
  return bits;
}

export async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

/**
 * The lowest counter that solves the challenge, as decimal text. `pause` runs
 * after every batch without a hit. Rejects when `maxHashes` found none.
 */
export async function findNonce(
  challenge: string,
  difficulty: number,
  pause?: () => Promise<void>,
  maxHashes = MAX_HASHES,
): Promise<string> {
  for (let start = 0; start < maxHashes; start += BATCH) {
    const digests = await Promise.all(
      Array.from({ length: BATCH }, (_, i) => sha256(`${challenge}.${start + i}`)),
    );
    const hit = digests.findIndex((digest) => leadingZeroBits(digest) >= difficulty);
    if (hit !== -1) return String(start + hit);
    await pause?.();
  }
  throw new Error(`no nonce in ${maxHashes} hashes`);
}

// Only inside a Worker: on the page this file is just the functions above.
if ("WorkerGlobalScope" in globalThis) {
  addEventListener("message", (event: MessageEvent<{ challenge: string; difficulty: number }>) => {
    const { challenge, difficulty } = event.data;
    findNonce(challenge, difficulty).then(
      (nonce) => {
        postMessage(nonce);
      },
      (error: unknown) => {
        console.warn("Proof-of-work search failed", error);
        postMessage(null);
      },
    );
  });
}
