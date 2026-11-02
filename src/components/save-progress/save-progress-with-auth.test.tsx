// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { stopProgressSync } from "@/client/progress-store";

import { flushGuestOutbox, sendCode, verifyCode } from "./auth-actions";
import { SaveProgressWithAuth } from "./save-progress-with-auth";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));
const useSession = vi.mocked(authClient.useSession);
function sessionOf(
  user: { id: string; isAnonymous: boolean } | null,
  sessionId = "session-1",
  error: { status: number } | null = null,
) {
  useSession.mockReturnValue({
    data: user && { user, session: { id: sessionId } },
    error,
    isRefetching: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}
const ACCOUNT = { id: "account-1", isAnonymous: false };
// What Better Auth does after a sign-in: it asks for the session, which names the new one.
const signInAnswer = () => {
  sessionOf(ACCOUNT, "session-2");
  return Promise.resolve({ ok: true as const });
};
vi.mock("@/client/progress-store", () => ({ stopProgressSync: vi.fn() }));
vi.mock("./auth-actions", () => ({
  flushGuestOutbox: vi.fn(),
  sendCode: vi.fn().mockResolvedValue({ ok: true }),
  verifyCode: vi.fn().mockResolvedValue({ ok: true }),
}));

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

beforeEach(() => {
  sessionOf(null);
  vi.mocked(verifyCode).mockReset().mockImplementation(signInAnswer);
  vi.mocked(flushGuestOutbox).mockReset();
  vi.mocked(stopProgressSync).mockClear();
  replace.mockClear();
});
afterEach(cleanup);

async function typeCode(code: string) {
  await settled(() => {
    fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: code } });
  });
}

const LOGIN = "Enter the email you saved your progress with. We'll send you a 6-digit code.";

describe("SaveProgressWithAuth", () => {
  it("keeps the save sub-line in save mode and in the gate's sign-up state", () => {
    const { unmount } = render(<SaveProgressWithAuth />);
    expect(screen.getByText(/saved on this device only/)).toBeTruthy();
    expect(screen.queryByText(LOGIN)).toBeNull();
    unmount();
    render(<SaveProgressWithAuth gateTitle="Save your start" />);
    expect(screen.getByText(/saved on this device only/)).toBeTruthy();
    expect(screen.queryByText(LOGIN)).toBeNull();
  });

  it("swaps to the log-in sub-line after I already have an account in the gate", () => {
    render(<SaveProgressWithAuth gateTitle="Save your start" />);
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.getByText(LOGIN)).toBeTruthy();
    expect(screen.queryByText(/saved on this device only/)).toBeNull();
  });

  it("signs in with the code and replaces the page with home", async () => {
    render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    expect(sendCode).toHaveBeenCalledWith("alex@example.com");
    await settled(() => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
    });
    expect(verifyCode).toHaveBeenCalledWith("alex@example.com", "481516");
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("in log-in mode titles the screen Log in, hides Not now and lands on home", async () => {
    replace.mockClear();
    render(<SaveProgressWithAuth login />);
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.queryByText("Not now")).toBeNull();
    expect(screen.queryByText("I already have an account")).toBeNull();
    expect(screen.getByText(LOGIN)).toBeTruthy();
    expect(screen.queryByText(/saved on this device only/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await settled(() => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
    });
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("as a guest, refuses to link while the flush fails, then links once it succeeds", async () => {
    sessionOf({ id: "guest-1", isAnonymous: true });
    vi.mocked(flushGuestOutbox).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await typeCode("481516");
    expect(flushGuestOutbox).toHaveBeenCalledWith("guest-1");
    expect(verifyCode).not.toHaveBeenCalled();
    expect(screen.getByText("That didn't work. Try again in a moment.")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
    await typeCode("481516");
    expect(verifyCode).toHaveBeenCalledWith("alex@example.com", "481516");
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("as a guest, stops the progress sync before the flush and the link", async () => {
    sessionOf({ id: "guest-1", isAnonymous: true });
    vi.mocked(flushGuestOutbox).mockResolvedValue(true);
    render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    expect(stopProgressSync).not.toHaveBeenCalled();
    await typeCode("481516");
    const [stopped] = vi.mocked(stopProgressSync).mock.invocationCallOrder;
    const [flushed] = vi.mocked(flushGuestOutbox).mock.invocationCallOrder;
    const [linked] = vi.mocked(verifyCode).mock.invocationCallOrder;
    expect(stopped).toBeLessThan(flushed ?? 0);
    expect(stopped).toBeLessThan(linked ?? 0);
  });

  it("verifies without a flush when there is no guest session", async () => {
    render(<SaveProgressWithAuth login />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await typeCode("481516");
    expect(flushGuestOutbox).not.toHaveBeenCalled();
    expect(verifyCode).toHaveBeenCalled();
  });

  it("goes home only once the session names the account", async () => {
    sessionOf({ id: "guest-1", isAnonymous: true });
    vi.mocked(flushGuestOutbox).mockResolvedValue(true);
    vi.mocked(verifyCode).mockResolvedValueOnce({ ok: true });
    const { rerender } = render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await typeCode("481516");
    expect(verifyCode).toHaveBeenCalledWith("alex@example.com", "481516");
    expect(replace).not.toHaveBeenCalled();
    sessionOf(ACCOUNT, "session-2");
    rerender(<SaveProgressWithAuth />);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("goes home anyway when asking for the session fails", async () => {
    sessionOf({ id: "guest-1", isAnonymous: true });
    vi.mocked(flushGuestOutbox).mockResolvedValue(true);
    vi.mocked(verifyCode).mockResolvedValueOnce({ ok: true });
    const { rerender } = render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await typeCode("481516");
    expect(replace).not.toHaveBeenCalled();
    sessionOf({ id: "guest-1", isAnonymous: true }, "session-1", { status: 500 });
    rerender(<SaveProgressWithAuth />);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("goes home anyway when the session still names the guest after a while", async () => {
    sessionOf({ id: "guest-1", isAnonymous: true });
    vi.mocked(flushGuestOutbox).mockResolvedValue(true);
    vi.mocked(verifyCode).mockResolvedValueOnce({ ok: true });
    render(<SaveProgressWithAuth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    vi.useFakeTimers();
    try {
      await typeCode("481516");
      act(() => {
        vi.advanceTimersByTime(2900);
      });
      expect(replace).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(replace).toHaveBeenCalledWith("/");
    } finally {
      vi.useRealTimers();
    }
  });

  it("replaces to the given returnTo after the code is verified", async () => {
    render(<SaveProgressWithAuth login returnTo="/admin" />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    });
    await typeCode("481516");
    expect(replace).toHaveBeenCalledWith("/admin");
    expect(replace).not.toHaveBeenCalledWith("/");
  });
});
