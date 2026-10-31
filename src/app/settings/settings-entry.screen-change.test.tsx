// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { createAuthClient } from "better-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import type * as SkeletonModule from "@/components/settings/loading-skeleton";

import { SettingsEntry } from "./settings-entry";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "abcdef1234" } }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));
// The real skeleton, counted: it draws nothing for 300 ms, so the DOM alone would miss it.
const skeleton = vi.hoisted(() => ({ renders: 0 }));
vi.mock("@/components/settings/loading-skeleton", async (importActual) => {
  const actual = await importActual<typeof SkeletonModule>();
  return {
    LoadingSkeleton: (props: SkeletonModule.LoadingSkeletonProps) => {
      skeleton.renders += 1;
      return actual.LoadingSkeleton(props);
    },
  };
});

const USER = {
  session: { id: "s1" },
  user: { id: "u1", isAnonymous: false, email: "alex@example.com" },
};

interface Ask {
  answer: (body: object | null) => void;
}

// Better Auth's real session store over a fake fetch: get-session waits for the test's answer.
function sessionChecks() {
  const asks: Ask[] = [];
  const fetchFake = () =>
    new Promise<Response>((resolve) => {
      asks.push({
        answer: (body) => {
          resolve(Response.json(body));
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
const logOutButton = () => screen.queryByRole("button", { name: /^Log out$/ });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  localStorage.clear();
  skeleton.renders = 0;
});

afterEach(() => {
  cleanup();
  // Lets Better Auth's store unmount (1 s after the page), so its window listeners go.
  vi.advanceTimersByTime(1000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("settings route on a screen change", () => {
  it("draws Settings on its first render for a known session while Better Auth checks it again", async () => {
    const asks = sessionChecks();
    // Home, the slow way: the session check answers, then the screen goes.
    const home = render(<SettingsEntry />);
    await pass(0);
    asks[0]!.answer(USER);
    await pass(0);
    expect(logOutButton()).toBeTruthy();
    home.unmount();
    // Past Better Auth's 1 s unmount delay: Settings mounts its store afresh and asks again.
    await pass(2000);
    skeleton.renders = 0;

    render(<SettingsEntry />);
    expect(logOutButton()).toBeTruthy();
    expect(skeleton.renders).toBe(0);
    await pass(0);
    expect(asks).toHaveLength(2);
    await pass(1000);
    expect(logOutButton()).toBeTruthy();
    asks[1]!.answer(USER);
    await pass(0);
    expect(logOutButton()).toBeTruthy();
    expect(skeleton.renders).toBe(0);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
  });
});
