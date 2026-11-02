// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import type { ProgressState } from "@/contracts/progress";
import { emptyState } from "@/domain/reducer";

import { HomeEntry } from "./home-entry";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/components/save-progress/auth-actions", () => ({
  sendCode: vi.fn(),
  verifyCode: vi.fn(),
}));
vi.mock("@/client/auth-client", () => ({
  authClient: { useSession: vi.fn(), signIn: { anonymous: vi.fn() } },
}));

const NOW = Date.parse("2026-05-10T12:00:00Z");
const DAY = { practiceMs: 0, reviews: 0, correct: 0, fresh: 0 };
const GATE = "Save your progress to keep learning";

const useSession = vi.mocked(authClient.useSession);
const anonymous = vi.mocked(authClient.signIn.anonymous);

function session(user: { isAnonymous: boolean } | null) {
  useSession.mockReturnValue({
    data: user && { user: { id: "u1", ...user }, session: { id: "session-1" } },
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

function progress(firstDay: string, syncState: "idle" | "halted" = "idle") {
  const state: ProgressState = { ...emptyState(), days: { [firstDay]: DAY } };
  vi.mocked(useProgress).mockReturnValue({
    state,
    isLoaded: true,
    status: { state: syncState, pending: 0 },
  } as ReturnType<typeof useProgress>);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await Promise.resolve();
  });
}

describe("HomeEntry without a session", () => {
  beforeEach(() => {
    session(null);
  });

  it("shows the first-visit screen and starts a guest into a lesson session", async () => {
    anonymous.mockResolvedValue({ data: {}, error: null });
    render(<HomeEntry />);
    await click("Start");
    expect(anonymous).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledWith("/session?kind=lesson");
  });

  it("sends a closed beta to /closed", async () => {
    anonymous.mockResolvedValue({
      data: null,
      error: { code: "signup_closed", status: 403 },
    });
    render(<HomeEntry />);
    await click("Start");
    expect(replace).toHaveBeenCalledWith("/closed");
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps the screen with an error line when sign-in fails", async () => {
    anonymous.mockResolvedValue({ data: null, error: { status: 500 } });
    render(<HomeEntry />);
    await click("Start");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("sends 'I already have progress' to the log-in screen", () => {
    render(<HomeEntry />);
    fireEvent.click(screen.getByRole("button", { name: "I already have progress" }));
    expect(push).toHaveBeenCalledWith("/save?mode=login");
  });
});

describe("HomeEntry with a session", () => {
  it("shows no gate to a guest whose first event is today", () => {
    session({ isAnonymous: true });
    progress("2026-05-10");
    render(<HomeEntry />);
    expect(screen.queryByText(GATE)).toBeNull();
  });

  it("gates a guest whose first event was yesterday, and switches to login", () => {
    session({ isAnonymous: true });
    progress("2026-05-09");
    render(<HomeEntry />);
    expect(screen.getByRole("heading", { name: GATE })).toBeTruthy();
    expect(screen.queryByText("Not now")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));
    expect(screen.getByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "I already have an account" })).toBeNull();
  });

  it("shows no gate to a saved user with old events", () => {
    session({ isAnonymous: false });
    progress("2026-04-01");
    render(<HomeEntry />);
    expect(screen.queryByText(GATE)).toBeNull();
  });

  it("shows the log-in line to a saved user whose sync is halted", () => {
    session({ isAnonymous: false });
    progress("2026-04-01", "halted");
    render(<HomeEntry />);
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it("shows no line to a guest whose sync is halted", () => {
    session({ isAnonymous: true });
    progress("2026-05-10", "halted");
    render(<HomeEntry />);
    expect(screen.queryByText(/Not saved/)).toBeNull();
  });
});
