// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { act, cleanup, render, screen } from "@testing-library/react";
import { createAuthClient } from "better-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import { authClient } from "@/client/auth-client";
import { clearProgressStore } from "@/client/progress-store";
import type * as SkeletonModule from "@/components/settings/loading-skeleton";

import { Learner } from "./learner";

vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));
// The real skeleton, counted: its own 300 ms delay would hide a render from the DOM.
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

const SKELETON = { name: "Loading" } as const;
let userCount = 0;

interface Ask {
  answer: (body: object | null) => void;
}

// Better Auth's real session store and the real progress store, with a fake server
// under both: get-session waits for the test's answer, /api/events answers at once.
function fakeBackend() {
  const asks: Ask[] = [];
  const server = new FakeServer();
  const fetchFake = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes("/get-session")) return server.fetch(input, init);
    return new Promise<Response>((resolve) => {
      asks.push({
        answer: (body) => {
          resolve(Response.json(body));
        },
      });
    });
  };
  vi.stubGlobal("fetch", vi.fn(fetchFake));
  const client = createAuthClient();
  vi.mocked(authClient.useSession).mockImplementation(
    () => client.useSession() as unknown as ReturnType<typeof authClient.useSession>,
  );
  return asks;
}

/** One learner screen; `drawn` records the screen's name each time its content renders. */
function renderScreen(name: string, drawn: string[]) {
  return render(
    <Learner signedOut={<p>signed out</p>}>
      {() => {
        drawn.push(name);
        return <p>{name}</p>;
      }}
    </Learner>,
  );
}

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  // setImmediate stays real: fake-indexeddb runs its requests on it.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  skeleton.renders = 0;
});

afterEach(() => {
  cleanup();
  clearProgressStore();
  // Lets Better Auth's store unmount (1 s after the page), so its window listeners go.
  vi.advanceTimersByTime(1000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Learner on a screen change", () => {
  const user = () => {
    userCount += 1;
    const id = `screen-change-${String(userCount)}`;
    return { session: { id: `s-${id}` }, user: { id, isAnonymous: false } };
  };

  /** Home, loaded the slow way: session check, then progress. Unmounted at the end. */
  async function firstScreen(asks: Ask[], session: object) {
    const drawn: string[] = [];
    const home = renderScreen("home", drawn);
    await pass(0);
    asks[0]!.answer(session);
    await pass(0);
    await vi.waitFor(() => {
      expect(screen.getByText("home")).toBeTruthy();
    });
    home.unmount();
    skeleton.renders = 0;
  }

  it("draws the next screen on its first render for the same user, without asking for the session again", async () => {
    const asks = fakeBackend();
    await firstScreen(asks, user());

    const drawn: string[] = [];
    renderScreen("progress", drawn);
    expect(screen.getByText("progress")).toBeTruthy();
    expect(skeleton.renders).toBe(0);
    await pass(2000);
    expect(drawn.every((name) => name === "progress")).toBe(true);
    expect(skeleton.renders).toBe(0);
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
    expect(screen.queryByText("signed out")).toBeNull();
    expect(asks).toHaveLength(1);
  });

  it("draws the next screen on its first render while Better Auth checks the session again in the background", async () => {
    const asks = fakeBackend();
    const session = user();
    await firstScreen(asks, session);
    // Past Better Auth's 1 s unmount delay: the next screen mounts its store afresh.
    await pass(2000);

    const drawn: string[] = [];
    renderScreen("settings", drawn);
    expect(screen.getByText("settings")).toBeTruthy();
    expect(skeleton.renders).toBe(0);
    await pass(0);
    expect(asks).toHaveLength(2);
    // The new check stays unanswered: the screen stays, with no skeleton and no retry.
    await pass(10_000);
    expect(screen.getByText("settings")).toBeTruthy();
    expect(asks).toHaveLength(2);
    asks[1]!.answer(session);
    await pass(0);
    expect(screen.getByText("settings")).toBeTruthy();
    expect(skeleton.renders).toBe(0);
    expect(screen.queryByRole("status", SKELETON)).toBeNull();
  });
});
