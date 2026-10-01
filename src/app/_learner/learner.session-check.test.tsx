// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { createAuthClient } from "better-auth/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { emptyState } from "@/domain/reducer";

import { Learner } from "./learner";

vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

const SKELETON = { name: "Loading" } as const;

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

// The decided behaviour (blocked.md, "30 loading-hang", 2026-10-01), tested over Better
// Auth's real session store with a fake fetch under it, so that asking again, dropping
// the stalled request and a late answer are the library's own behaviour, not a mock's.
describe("Learner session check", () => {
  const USER = { session: { id: "s1" }, user: { id: "u1", isAnonymous: false } };
  // A check that stays unanswered is given up after 8 s. Seconds from one try to the next:
  const UNANSWERED_GAPS_S = [8, 8, 8, 16, 30, 30, 30];
  // A check that failed is asked again after 2 s, doubling up to 30 s:
  const FAILED_GAPS_S = [2, 4, 8, 16, 30, 30, 30];

  interface Ask {
    signal: AbortSignal | null | undefined;
    answer: (body: object | null, status?: number) => void;
    fail: () => void;
  }

  /** Every get-session request the page sends lands here and waits for the test's answer. */
  function sessionChecks() {
    const asks: Ask[] = [];
    const fetchFake = (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        asks.push({
          signal: init?.signal,
          answer: (body, status = 200) => {
            resolve(status === 200 ? Response.json(body) : new Response(null, { status }));
          },
          fail: () => {
            reject(new TypeError("Load failed"));
          },
        });
      });
    vi.stubGlobal("fetch", vi.fn(fetchFake));
    const client = createAuthClient();
    vi.mocked(authClient.useSession).mockImplementation(
      () => client.useSession() as unknown as ReturnType<typeof authClient.useSession>,
    );
    return asks;
  }

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  const expectSkeletonOnly = () => {
    expect(screen.getByRole("status", SKELETON)).toBeTruthy();
    expect(screen.queryByText("signed out")).toBeNull();
    expect(screen.queryByText("learner ready")).toBeNull();
  };

  beforeEach(() => {
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: true,
    } as ReturnType<typeof useProgress>);
  });

  // Lets Better Auth's store unmount (1 s after the page), so its window listeners go.
  afterEach(() => {
    cleanup();
    vi.advanceTimersByTime(1000);
  });

  it("asks again when the session check has not answered after 8 s, and shows the learner once it answers", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(7999);
    expect(asks).toHaveLength(1);
    expectSkeletonOnly();
    await pass(1);
    expect(asks).toHaveLength(2);
    expect(asks[0]!.signal?.aborted).toBe(true);
    expectSkeletonOnly();
    asks[1]!.answer(USER);
    await pass(0);
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    // The answer to the request that was given up on comes late and says "nobody".
    asks[0]!.answer(null);
    await pass(60_000);
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(asks).toHaveLength(2);
  });

  it("keeps asking an unanswered session check, 8 s apart at first and never more than 30 s apart", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    for (const [tries, gap] of UNANSWERED_GAPS_S.entries()) {
      await pass(gap * 1000 - 1);
      expect(asks, `just before try ${tries + 2}`).toHaveLength(tries + 1);
      await pass(1);
      expect(asks, `try ${tries + 2}, ${gap} s after the one before`).toHaveLength(tries + 2);
      expectSkeletonOnly();
    }
  });

  it("keeps the skeleton when the session check fails, asks again and shows the learner once it answers", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    asks[0]!.answer(null, 500);
    await pass(1999);
    expect(asks).toHaveLength(1);
    expectSkeletonOnly();
    await pass(1);
    expect(asks).toHaveLength(2);
    expectSkeletonOnly();
    asks[1]!.answer(USER);
    await pass(0);
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(screen.queryByText("signed out")).toBeNull();
  });

  it("keeps the skeleton when the network drops the session check, and shows the signed-out screen only on a real answer", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    asks[0]!.fail();
    await pass(2000);
    expect(asks).toHaveLength(2);
    expectSkeletonOnly();
    asks[1]!.answer(null);
    await pass(0);
    expect(screen.getByText("signed out")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
  });

  it("waits longer after each failed session check, and never more than 30 s", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    for (const [tries, gap] of FAILED_GAPS_S.entries()) {
      asks[tries]!.answer(null, 500);
      await pass(gap * 1000 - 1);
      expect(asks, `just before try ${tries + 2}`).toHaveLength(tries + 1);
      await pass(1);
      expect(asks, `try ${tries + 2}, ${gap} s after the failure`).toHaveLength(tries + 2);
      expectSkeletonOnly();
    }
  });

  it("shows the signed-out screen when the answer is that nobody is signed in, and does not ask again", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    asks[0]!.answer(null);
    await pass(0);
    expect(screen.getByText("signed out")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    await pass(120_000);
    expect(asks).toHaveLength(1);
    expect(screen.getByText("signed out")).toBeTruthy();
  });

  it("shows the signed-out screen when the session check is answered with 401, and does not ask again", async () => {
    const asks = sessionChecks();
    renderLearner();
    await pass(0);
    asks[0]!.answer(null, 401);
    await pass(0);
    expect(screen.getByText("signed out")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    await pass(120_000);
    expect(asks).toHaveLength(1);
    expect(screen.getByText("signed out")).toBeTruthy();
  });

  it("leaves a learner on the screen when a later session check fails or never answers", async () => {
    const asks = sessionChecks();
    const mounted = vi.fn();
    function Screen() {
      useEffect(mounted, []);
      return <p>learner ready</p>;
    }
    render(<Learner signedOut={<p>signed out</p>}>{() => <Screen />}</Learner>);
    await pass(0);
    asks[0]!.answer(USER);
    await pass(0);
    expect(screen.getByText("learner ready")).toBeTruthy();
    // Better Auth asks again when the browser comes back online.
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await pass(0);
    expect(asks).toHaveLength(2);
    asks[1]!.answer(null, 500);
    await pass(10_000);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await pass(120_000);
    expect(asks).toHaveLength(3);
    expect(screen.getByText("learner ready")).toBeTruthy();
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    expect(screen.queryByText("signed out")).toBeNull();
    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
