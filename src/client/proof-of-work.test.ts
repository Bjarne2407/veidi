import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POW_HEADER, solveChallenge } from "./proof-of-work";
import { findNonce, leadingZeroBits, sha256 } from "./proof-of-work.worker";

// The shared known-answer vector: the server's test (src/server/auth/proof-of-work.test.ts)
// holds the same four values.
const VECTOR = {
  challenge:
    "eyJpZCI6IjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMSIsImJpbmQiOiJFTnRaZWc5bTlLUnlTcEl0VHlydkVLMEpCUVNpSHhQY0lPWUYyM2R0TGFzIiwiZGlmZmljdWx0eSI6MTUsImV4cCI6MTc5MDg1NjMwMDAwMH0.gp__UOsHfBbfkEZodiJnYXu7E4iNlWuUMLmHTLqDfyA",
  nonce: "16889",
  difficulty: 15,
  digest: "0001c8ab405d0ad4b077dc6c34a67e607a477c7b61312ac3e51444a06dabd283",
};
// How many hashes the solver asks for at once (BATCH in proof-of-work.worker.ts).
const BATCH = 512;

// Counted by the test itself, with node:crypto, not with the code under test.
function zeroBits(text: string): number {
  const digest = createHash("sha256").update(text).digest();
  const bits = Array.from(digest, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits.includes("1") ? bits.indexOf("1") : bits.length;
}

// An unsigned challenge that names this difficulty: the solver reads only the payload.
function challengeOf(fields: unknown): string {
  const payload = btoa(JSON.stringify(fields)).replaceAll("=", "");
  return `${payload.replaceAll("+", "-").replaceAll("/", "_")}.signature`;
}

type Listener = (event: { data?: unknown; message?: string }) => void;

// A Worker that records what it is sent and answers when the test says so.
class FakeWorker {
  static readonly started: FakeWorker[] = [];
  readonly posted: unknown[] = [];
  terminated = false;
  private readonly listeners = new Map<string, Listener>();

  constructor(
    readonly url: URL,
    readonly options: WorkerOptions,
  ) {
    FakeWorker.started.push(this);
  }

  addEventListener(type: string, listener: Listener) {
    this.listeners.set(type, listener);
  }
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  emit(type: "message" | "error", event: { data?: unknown; message?: string }) {
    this.listeners.get(type)?.(event);
  }
}

// The worker the solver started, once it has been sent its request.
async function startedWorker(): Promise<FakeWorker> {
  await vi.waitFor(() => {
    expect(FakeWorker.started[0]?.posted).toHaveLength(1);
  });
  return FakeWorker.started[0]!;
}

beforeEach(() => {
  FakeWorker.started.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the known-answer vector", () => {
  it("hashes challenge.nonce to the server's digest", async () => {
    const digest = await sha256(`${VECTOR.challenge}.${VECTOR.nonce}`);
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    expect(hex).toBe(VECTOR.digest);
  });

  it("meets its difficulty with its nonce, exactly", async () => {
    const digest = await sha256(`${VECTOR.challenge}.${VECTOR.nonce}`);
    expect(leadingZeroBits(digest)).toBe(VECTOR.difficulty);
    expect(zeroBits(`${VECTOR.challenge}.${VECTOR.nonce}`)).toBe(VECTOR.difficulty);
  });
});

describe("leadingZeroBits", () => {
  it("counts the zero bits before the first set bit", () => {
    expect(leadingZeroBits(Uint8Array.of(0x80, 0))).toBe(0);
    expect(leadingZeroBits(Uint8Array.of(0, 0x01, 0xff))).toBe(15);
    expect(leadingZeroBits(Uint8Array.of(0, 0))).toBe(16);
  });
});

describe("findNonce", () => {
  it("finds the lowest nonce that meets a test difficulty", async () => {
    const nonce = await findNonce("test.challenge", 10);
    expect(nonce).toMatch(/^\d+$/);
    expect(zeroBits(`test.challenge.${nonce}`)).toBeGreaterThanOrEqual(10);
    for (let n = 0; n < Number(nonce); n++) {
      expect(zeroBits(`test.challenge.${n}`)).toBeLessThan(10);
    }
  });

  it("rejects when no nonce meets the difficulty within its limit of hashes", async () => {
    // The digest is stubbed so that no nonce ever fits; a small limit keeps the search short.
    const digest = vi
      .spyOn(crypto.subtle, "digest")
      .mockResolvedValue(new Uint8Array(32).fill(0xff).buffer);
    await expect(findNonce("test.challenge", 1, undefined, 2048)).rejects.toThrow(
      "no nonce in 2048 hashes",
    );
    expect(digest).toHaveBeenCalledTimes(2048);
  });
});

describe("solveChallenge without Worker", () => {
  beforeEach(() => {
    vi.stubGlobal("Worker", undefined);
  });

  it("solves the vector on the main thread, as the header value", async () => {
    const solution = await solveChallenge(VECTOR.challenge);
    expect(solution).toBe(`${VECTOR.challenge}.${VECTOR.nonce}`);
    expect(solution.length).toBeLessThanOrEqual(512);
    expect(POW_HEADER).toBe("x-veidi-pow");
  });

  it("yields to the page after every batch that had no hit", async () => {
    const timeout = vi.spyOn(globalThis, "setTimeout");
    await solveChallenge(VECTOR.challenge);
    const yields = timeout.mock.calls.filter(([, delay]) => delay === 0);
    expect(yields).toHaveLength(Math.floor(Number(VECTOR.nonce) / BATCH));
  });

  it("reads the difficulty from the challenge's payload", async () => {
    const solution = await solveChallenge(challengeOf({ difficulty: 9, extra: "ignored" }));
    expect(zeroBits(solution)).toBeGreaterThanOrEqual(9);
  });

  it.each([
    ["no payload", ".signature"],
    ["not base64url", "%%%.signature"],
    ["not JSON", `${btoa("not json")}.signature`],
    ["no difficulty", challengeOf({ id: "x" })],
    ["a difficulty that is no number", challengeOf({ difficulty: "9" })],
    ["a difficulty above 256", challengeOf({ difficulty: 257 })],
  ])("rejects a challenge with %s", async (_, challenge) => {
    await expect(solveChallenge(challenge)).rejects.toThrow(/unreadable/);
  });
});

describe("solveChallenge with a Worker", () => {
  beforeEach(() => {
    vi.stubGlobal("Worker", FakeWorker);
  });

  it("starts a module worker, sends it the challenge and its difficulty, and ends it after the answer", async () => {
    const solving = solveChallenge(VECTOR.challenge);
    const worker = await startedWorker();
    expect(worker.url.pathname).toMatch(/\/proof-of-work\.worker\.ts$/);
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.posted).toEqual([{ challenge: VECTOR.challenge, difficulty: VECTOR.difficulty }]);
    expect(worker.terminated).toBe(false);

    worker.emit("message", { data: VECTOR.nonce });
    await expect(solving).resolves.toBe(`${VECTOR.challenge}.${VECTOR.nonce}`);
    expect(worker.terminated).toBe(true);
    expect(FakeWorker.started).toHaveLength(1);
  });

  it("rejects when the worker found no nonce", async () => {
    const solving = solveChallenge(VECTOR.challenge);
    const worker = await startedWorker();
    worker.emit("message", { data: null });
    await expect(solving).rejects.toThrow(/no nonce/);
    expect(worker.terminated).toBe(true);
  });

  it("solves on the main thread when the worker errors", async () => {
    const solving = solveChallenge(VECTOR.challenge);
    const worker = await startedWorker();
    worker.emit("error", { message: "blocked" });
    await expect(solving).resolves.toBe(`${VECTOR.challenge}.${VECTOR.nonce}`);
    expect(worker.terminated).toBe(true);
    expect(console.warn).toHaveBeenCalledWith("Proof-of-work worker failed", "blocked");
  });

  it("solves on the main thread when the worker cannot be constructed", async () => {
    vi.stubGlobal("Worker", function refused() {
      throw new DOMException("refused", "SecurityError");
    });
    await expect(solveChallenge(VECTOR.challenge)).resolves.toBe(
      `${VECTOR.challenge}.${VECTOR.nonce}`,
    );
    expect(console.warn).toHaveBeenCalledWith(
      "Proof-of-work worker did not start",
      expect.any(DOMException),
    );
  });
});
