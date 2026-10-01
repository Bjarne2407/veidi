// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { emptyState } from "@/domain/reducer";

import { Learner } from "./learner";

vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

const SKELETON = { name: "Loading" } as const;

function session(value: { data: object | null; isPending: boolean }) {
  vi.mocked(authClient.useSession).mockReturnValue(
    value as unknown as ReturnType<typeof authClient.useSession>,
  );
}

function renderLearner() {
  return render(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
}

beforeEach(() => {
  vi.useFakeTimers();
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

describe("Learner while loading", () => {
  it("shows the skeleton after 300 ms while the session is pending", () => {
    session({ data: null, isPending: true });
    renderLearner();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
    expect(screen.queryByText("signed out")).toBeNull();
  });

  it("shows the skeleton after 300 ms while progress is loading, then the screen", () => {
    session({ data: { user: { id: "u1", isAnonymous: false } }, isPending: false });
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: false,
    } as ReturnType<typeof useProgress>);
    const view = renderLearner();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: true,
    } as ReturnType<typeof useProgress>);
    view.rerender(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
  });
});
