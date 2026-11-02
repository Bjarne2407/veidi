// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { SAVE_COPY } from "@/components/save-progress/copy";

import SavePage, { generateMetadata } from "./page";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/components/save-progress/auth-actions", () => ({
  sendCode: vi.fn().mockResolvedValue({ ok: true }),
  // A sign-in makes Better Auth ask for the session again, which then names the new one.
  verifyCode: vi.fn(async () => {
    const { authClient } = await import("@/client/auth-client");
    vi.mocked(authClient.useSession).mockReturnValue({
      data: {
        user: { id: "account-1", isAnonymous: false },
        session: { id: "session-2" },
      },
      error: null,
      isPending: false,
      isRefetching: false,
    } as unknown as ReturnType<typeof authClient.useSession>);
    return { ok: true };
  }),
  flushGuestOutbox: vi.fn(),
}));

vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

beforeEach(() => {
  replace.mockClear();
  vi.mocked(authClient.useSession).mockReturnValue({
    data: null,
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
});

afterEach(cleanup);

const login = { searchParams: Promise.resolve({ mode: "login" }) };
const plain = { searchParams: Promise.resolve({}) };

describe("save page", () => {
  it("titles the document Log in in log-in mode", async () => {
    expect((await generateMetadata(login)).title).toBe("Log in");
  });

  it("titles the document Save your progress otherwise", async () => {
    expect((await generateMetadata(plain)).title).toBe("Save your progress");
  });

  it("shows the Log in heading and no Not now in log-in mode", async () => {
    render(await SavePage(login));
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.queryByText("Not now")).toBeNull();
  });

  it("shows the Keep your progress heading and Not now in plain mode", async () => {
    render(await SavePage(plain));
    expect(screen.getByRole("heading", { name: SAVE_COPY.emailTitle })).toBeTruthy();
    expect(screen.getByText(SAVE_COPY.notNow)).toBeTruthy();
  });

  async function logInFrom(searchParams: Record<string, string>) {
    render(await SavePage({ searchParams: Promise.resolve({ mode: "login", ...searchParams }) }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@example.com" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send code" }));
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
      await Promise.resolve();
    });
  }

  it("replaces to /admin after a log-in with next=admin", async () => {
    await logInFrom({ next: "admin" });
    expect(replace).toHaveBeenCalledWith("/admin");
  });

  it("replaces to / after a log-in without next", async () => {
    await logInFrom({});
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("replaces to / after a log-in with an unknown next", async () => {
    await logInFrom({ next: "https://evil.example" });
    expect(replace).toHaveBeenCalledWith("/");
  });
});
