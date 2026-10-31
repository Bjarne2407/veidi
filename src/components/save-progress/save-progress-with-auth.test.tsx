// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";

import { flushGuestOutbox, sendCode, verifyCode } from "./auth-actions";
import { SaveProgressWithAuth } from "./save-progress-with-auth";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));
const useSession = vi.mocked(authClient.useSession);
function sessionOf(user: { id: string; isAnonymous: boolean } | null) {
  useSession.mockReturnValue({ data: user && { user } } as unknown as ReturnType<
    typeof authClient.useSession
  >);
}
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
  vi.mocked(verifyCode).mockClear();
  vi.mocked(flushGuestOutbox).mockReset();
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
