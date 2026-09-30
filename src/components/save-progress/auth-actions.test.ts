import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";

import { deleteAccount, errorKind, sendCode, verifyCode } from "./auth-actions";

vi.mock("@/client/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: vi.fn() },
    signIn: { emailOtp: vi.fn() },
  },
}));

const send = vi.mocked(authClient.emailOtp.sendVerificationOtp);
const signIn = vi.mocked(authClient.signIn.emailOtp);

function fail(status: number, code?: string) {
  return { data: null, error: { status, statusText: "", code, message: "" } };
}

beforeEach(() => {
  send.mockReset();
  signIn.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("errorKind", () => {
  it.each([
    [400, "INVALID_OTP", "wrong"],
    [400, "OTP_EXPIRED", "expired"],
    [403, "TOO_MANY_ATTEMPTS", "too-many-tries"],
    [403, "signup_closed", "signup-closed"],
    [403, undefined, "unknown"],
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
