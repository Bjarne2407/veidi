import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { lesson, ok } from "@/client/__fixtures__/sync";
import { authClient } from "@/client/auth-client";
import type { EventQueue } from "@/client/queue";
import type { ProgressEvent } from "@/contracts/events";

import { deleteAccount, errorKind, flushGuestOutbox, sendCode, verifyCode } from "./auth-actions";

vi.mock("@/client/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: vi.fn() },
    signIn: { emailOtp: vi.fn() },
  },
}));

let outbox: ProgressEvent[] = [];
const fakeQueue: EventQueue = {
  enqueue: (event) => {
    outbox.push(event);
    return Promise.resolve();
  },
  pending: () => Promise.resolve([...outbox]),
  ack: (ids) => {
    outbox = outbox.filter((e) => !ids.includes(e.id));
    return Promise.resolve();
  },
  close: () => undefined,
};
const queueFor = vi.hoisted(() => vi.fn());
vi.mock("@/client/queue", () => ({ queueFor }));

const solveChallenge = vi.hoisted(() => vi.fn<(challenge: string) => Promise<string>>());
vi.mock("@/client/proof-of-work", () => ({ POW_HEADER: "x-veidi-pow", solveChallenge }));

const send = vi.mocked(authClient.emailOtp.sendVerificationOtp);
const signIn = vi.mocked(authClient.signIn.emailOtp);

function fail(status: number, code?: string) {
  return { data: null, error: { status, statusText: "", code, message: "" } };
}

// The server's answer to a send that needs a proof of work; `challenge` is left out when undefined.
function proofRequired(challenge?: string) {
  const error = {
    ...fail(403, "POW_REQUIRED").error,
    ...(challenge !== undefined && { challenge }),
  };
  return { data: null, error };
}

beforeEach(() => {
  queueFor.mockReset().mockReturnValue(fakeQueue);
  send.mockReset();
  signIn.mockReset();
  solveChallenge.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("errorKind", () => {
  it.each([
    [400, "INVALID_OTP", "wrong"],
    [400, "OTP_EXPIRED", "expired"],
    [403, "TOO_MANY_ATTEMPTS", "too-many-tries"],
    [403, "signup_closed", "signup-closed"],
    [403, undefined, "unknown"],
    [403, "POW_REQUIRED", "rate-limited"],
    [429, undefined, "rate-limited"],
    [500, undefined, "unknown"],
    [400, "INVALID_EMAIL", "unknown"],
  ] as const)("maps %i %s to %s", (status, code, kind) => {
    expect(errorKind({ status, code })).toBe(kind);
  });
});

describe("sendCode", () => {
  it("asks for a sign-in code for the address", async () => {
    send.mockResolvedValue({ data: { success: true }, error: null });
    await expect(sendCode("alex@example.com")).resolves.toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith({ email: "alex@example.com", type: "sign-in" });
  });

  it("reports a rate limit", async () => {
    send.mockResolvedValue(fail(429));
    await expect(sendCode("alex@example.com")).resolves.toEqual({
      ok: false,
      error: "rate-limited",
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(solveChallenge).not.toHaveBeenCalled();
  });

  it("solves a required proof of work and asks exactly once more, with the solution in x-veidi-pow", async () => {
    send.mockResolvedValueOnce(proofRequired("payload.signature"));
    send.mockResolvedValueOnce({ data: { success: true }, error: null });
    solveChallenge.mockResolvedValue("payload.signature.42");

    await expect(sendCode("alex@example.com")).resolves.toEqual({ ok: true });
    expect(solveChallenge).toHaveBeenCalledExactlyOnceWith("payload.signature");
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenNthCalledWith(1, { email: "alex@example.com", type: "sign-in" });
    expect(send).toHaveBeenNthCalledWith(2, {
      email: "alex@example.com",
      type: "sign-in",
      fetchOptions: { headers: { "x-veidi-pow": "payload.signature.42" } },
    });
  });

  it("reports a rate limit when the retry is asked for a proof of work again, without a third request", async () => {
    send.mockResolvedValueOnce(proofRequired("payload.signature"));
    send.mockResolvedValueOnce(proofRequired("another.challenge"));
    solveChallenge.mockResolvedValue("payload.signature.42");

    await expect(sendCode("alex@example.com")).resolves.toEqual({
      ok: false,
      error: "rate-limited",
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(solveChallenge).toHaveBeenCalledTimes(1);
  });

  it("reports a rate limit without a retry when the proof of work cannot be solved", async () => {
    send.mockResolvedValue(proofRequired("payload.signature"));
    solveChallenge.mockRejectedValue(new Error("no nonce found"));

    await expect(sendCode("alex@example.com")).resolves.toEqual({
      ok: false,
      error: "rate-limited",
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith("Proof of work failed", expect.any(Error));
  });

  it("reports a rate limit without a retry when the proof-of-work answer has no challenge", async () => {
    send.mockResolvedValue(proofRequired());

    await expect(sendCode("alex@example.com")).resolves.toEqual({
      ok: false,
      error: "rate-limited",
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(solveChallenge).not.toHaveBeenCalled();
  });

  it("reports the retry's own error", async () => {
    send.mockResolvedValueOnce(proofRequired("payload.signature"));
    send.mockResolvedValueOnce(fail(500));
    solveChallenge.mockResolvedValue("payload.signature.42");

    await expect(sendCode("alex@example.com")).resolves.toEqual({ ok: false, error: "unknown" });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("reports a server error as unknown, not as a lost connection", async () => {
    send.mockResolvedValue(fail(500));
    await expect(sendCode("alex@example.com")).resolves.toEqual({ ok: false, error: "unknown" });
  });

  it("reports a network failure when fetch rejects", async () => {
    send.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(sendCode("alex@example.com")).resolves.toEqual({ ok: false, error: "network" });
  });
});

describe("verifyCode", () => {
  it("signs in with the email and code", async () => {
    signIn.mockResolvedValue({ data: {}, error: null });
    await expect(verifyCode("alex@example.com", "123456")).resolves.toEqual({ ok: true });
    expect(signIn).toHaveBeenCalledWith({ email: "alex@example.com", otp: "123456" });
  });

  it("reports a wrong code", async () => {
    signIn.mockResolvedValue(fail(400, "INVALID_OTP"));
    await expect(verifyCode("alex@example.com", "000000")).resolves.toEqual({
      ok: false,
      error: "wrong",
    });
  });
});

describe("deleteAccount", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function reply(status: number, body: unknown) {
    fetchMock.mockResolvedValue(Response.json(body, { status }));
  }

  it("sends DELETE /api/account and is true on 200 with isDeleted", async () => {
    reply(200, { isDeleted: true });
    await expect(deleteAccount()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/api/account", { method: "DELETE" });
  });

  it("is false on a 200 that does not say isDeleted", async () => {
    reply(200, { ok: true });
    await expect(deleteAccount()).resolves.toBe(false);
  });

  it.each([401, 500])("is false on %i", async (status) => {
    reply(status, { error: "x" });
    await expect(deleteAccount()).resolves.toBe(false);
  });

  it("logs and is false when fetch rejects", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(deleteAccount()).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith("Account deletion failed", expect.any(TypeError));
  });
});

describe("flushGuestOutbox", () => {
  beforeEach(() => {
    outbox = [lesson(1), lesson(2)];
  });

  it("is true once the server has taken every event", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok());
    await expect(flushGuestOutbox("guest-1", { fetch: fetchMock })).resolves.toBe(true);
    expect(outbox).toEqual([]);
  });

  it("is false while events are still queued because fetch rejects", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(flushGuestOutbox("guest-1", { fetch: fetchMock })).resolves.toBe(false);
    expect(outbox).toHaveLength(2);
  });

  it.each([500, 409])("is false with the outbox intact on a %i response", async (status) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ error: "x" }), { status }));
    await expect(flushGuestOutbox("guest-1", { fetch: fetchMock })).resolves.toBe(false);
    expect(outbox).toHaveLength(2);
  });

  it("is false when the queue cannot be read, even though the engine looks idle", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok());
    queueFor.mockReturnValue({
      ...fakeQueue,
      pending: () => Promise.reject(new Error("connection lost")),
    });
    await expect(flushGuestOutbox("guest-1", { fetch: fetchMock })).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith("Guest outbox flush failed", expect.any(Error));
    expect(outbox).toHaveLength(2);
  });

  it("is false and logs when the queue cannot be opened", async () => {
    queueFor.mockImplementation(() => {
      throw new Error("no IndexedDB");
    });
    await expect(flushGuestOutbox("guest-1")).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith("Guest outbox flush failed", expect.any(Error));
  });
});
