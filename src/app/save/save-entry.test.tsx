// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { SAVE_COPY } from "@/components/save-progress/copy";
import type { CardState, ProgressState } from "@/contracts/progress";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { SaveEntry } from "./save-entry";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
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
  flushGuestOutbox: vi.fn().mockResolvedValue(true),
}));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

const LIVE_IDS = CONTENT.units.flatMap((u) =>
  u.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id)),
);
const NO_COUNT = "Your progress is saved on this device only.";

function session(user: { isAnonymous: boolean } | null) {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: user && { user: { id: "u1", ...user }, session: { id: "session-1" } },
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

function learned(ids: string[], isLoaded = true) {
  const cards = Object.fromEntries(ids.map((id) => [id, {} as CardState]));
  const state: ProgressState = { ...emptyState(), cards };
  vi.mocked(useProgress).mockReturnValue({ state, isLoaded } as ReturnType<typeof useProgress>);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("save entry", () => {
  it("names the phrase count for a guest with two or more", () => {
    session({ isAnonymous: true });
    learned(LIVE_IDS.slice(0, 5));
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(/^Your first 5 phrases are saved on this device only/)).toBeTruthy();
  });

  it("ignores cards for items no longer in the content", () => {
    session({ isAnonymous: true });
    learned([...LIVE_IDS.slice(0, 2), "gone-item"]);
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(/^Your first 2 phrases/)).toBeTruthy();
  });

  it("does not count a card for a removed item", () => {
    session({ isAnonymous: true });
    learned([...LIVE_IDS.slice(0, 2), "d01-02"]);
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(/^Your first 2 phrases/)).toBeTruthy();
  });

  it.each([0, 1])("falls back to the no-count sentence for a guest with %i", (n) => {
    session({ isAnonymous: true });
    learned(LIVE_IDS.slice(0, n));
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(new RegExp(`^${NO_COUNT}`))).toBeTruthy();
  });

  it("renders nothing until a guest's progress has loaded", () => {
    session({ isAnonymous: true });
    learned(LIVE_IDS.slice(0, 5), false);
    const { container } = render(<SaveEntry login={false} returnTo="/" />);
    expect(container.innerHTML).toBe("");
  });

  it("shows no count and loads no progress in log-in mode", () => {
    session(null);
    render(<SaveEntry login returnTo="/" />);
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(useProgress).not.toHaveBeenCalled();
  });

  it("renders nothing while the session is pending", () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: true,
    } as unknown as ReturnType<typeof authClient.useSession>);
    const { container } = render(<SaveEntry login={false} returnTo="/" />);
    expect(container.innerHTML).toBe("");
  });

  it("shows the no-count screen and loads no progress for a signed-out visitor", () => {
    session(null);
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(new RegExp(`^${NO_COUNT}`))).toBeTruthy();
    expect(useProgress).not.toHaveBeenCalled();
  });

  it("shows the no-count screen and loads no progress for a saved account", () => {
    session({ isAnonymous: false });
    render(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByText(new RegExp(`^${NO_COUNT}`))).toBeTruthy();
    expect(useProgress).not.toHaveBeenCalled();
  });

  it("keeps the flow mounted when the session turns into a saved account", () => {
    session({ isAnonymous: true });
    learned(LIVE_IDS.slice(0, 5));
    const { rerender } = render(<SaveEntry login={false} returnTo="/" />);
    const field = screen.getByPlaceholderText(SAVE_COPY.emailPlaceholder);
    fireEvent.change(field, { target: { value: "a@b.ee" } });
    session({ isAnonymous: false });
    rerender(<SaveEntry login={false} returnTo="/" />);
    expect(screen.getByPlaceholderText<HTMLInputElement>(SAVE_COPY.emailPlaceholder).value).toBe(
      "a@b.ee",
    );
  });

  describe.each([
    ["log-in", null, true],
    ["signed-out", null, false],
    ["guest", { isAnonymous: true }, false],
  ] as const)("returnTo on the %s screen", (_name, user, login) => {
    it.each(["/", "/admin"] as const)("replaces to %s once the code is verified", async (to) => {
      session(user);
      learned(LIVE_IDS.slice(0, 5));
      render(<SaveEntry login={login} returnTo={to} />);
      fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.ee" } });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Send code" }));
        await Promise.resolve();
      });
      await act(async () => {
        fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
        await Promise.resolve();
      });
      expect(replace).toHaveBeenCalledWith(to);
    });
  });
});
