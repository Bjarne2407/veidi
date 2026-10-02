// The browser's side of the send-code proof of work (L4; the server's is
// src/server/auth/proof-of-work.ts). A challenge is `<payload>.<signature>`,
// the payload base64url of JSON that names the difficulty. The answer is
// `<challenge>.<nonce>` whose SHA-256 starts with that many zero bits, sent
// back in a header. The search (proof-of-work.worker.ts) runs in a Worker, or
// on the main thread in batches where a Worker can't start.
import { z } from "zod";

import { findNonce } from "./proof-of-work.worker";

export const POW_HEADER = "x-veidi-pow";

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
  .pipe(z.object({ difficulty: z.int().min(0).max(256) }));

// The difficulty a challenge names, or null when its payload can't be read.
function difficultyOf(challenge: string): number | null {
  const payload = challenge.split(".")[0] ?? "";
  if (!/^[\w-]+$/.test(payload) || payload.length % 4 === 1) return null;
  const text = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
  const parsed = payloadSchema.safeParse(text);
  return parsed.success ? parsed.data.difficulty : null;
}

// Lets the page paint and take input between batches.
function yieldToPage(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// Null when this browser has no Worker or refuses to start one.
function startWorker(): Worker | null {
  try {
    return new Worker(new URL("./proof-of-work.worker.ts", import.meta.url), { type: "module" });
  } catch (error) {
    console.warn("Proof-of-work worker did not start", error);
    return null;
  }
}

// The worker answers with the nonce, or with null when it found none. A worker
// that errors (its script blocked or not loaded) hands the search to the main thread.
function findNonceInWorker(worker: Worker, challenge: string, difficulty: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    worker.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") resolve(event.data);
      else reject(new Error("the worker found no nonce"));
    });
    worker.addEventListener("error", (event) => {
      console.warn("Proof-of-work worker failed", event.message);
      resolve(findNonce(challenge, difficulty, yieldToPage));
    });
    worker.postMessage({ challenge, difficulty });
  }).finally(() => {
    worker.terminate();
  });
}

/** The header value that answers the challenge: `<challenge>.<nonce>`. Rejects when it can't be solved. */
export async function solveChallenge(challenge: string): Promise<string> {
  const difficulty = difficultyOf(challenge);
  if (difficulty === null) throw new Error("unreadable proof-of-work challenge");
  const worker = startWorker();
  const nonce = await (worker
    ? findNonceInWorker(worker, challenge, difficulty)
    : findNonce(challenge, difficulty, yieldToPage));
  return `${challenge}.${nonce}`;
}
