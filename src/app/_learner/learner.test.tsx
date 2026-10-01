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

  it("keeps the skeleton up from 300 ms when the phase changes from session to progress", () => {
    session({ data: null, isPending: true });
    const view = renderLearner();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
    session({ data: { user: { id: "u1", isAnonymous: false } }, isPending: false });
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: false,
    } as ReturnType<typeof useProgress>);
    view.rerender(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
  });

  it("counts the 300 ms from the start of the load across both phases", () => {
    session({ data: null, isPending: true });
    const view = renderLearner();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    session({ data: { user: { id: "u1", isAnonymous: false } }, isPending: false });
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: false,
    } as ReturnType<typeof useProgress>);
    view.rerender(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    act(() => {
      vi.advanceTimersByTime(99);
    });
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
  });

  it("never shows the skeleton for a load that finishes under 300 ms over two phases", () => {
    session({ data: null, isPending: true });
    const view = renderLearner();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    session({ data: { user: { id: "u1", isAnonymous: false } }, isPending: false });
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: false,
    } as ReturnType<typeof useProgress>);
    view.rerender(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: true,
    } as ReturnType<typeof useProgress>);
    view.rerender(<Learner signedOut={<p>signed out</p>}>{() => <p>learner ready</p>}</Learner>);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
  });
});
