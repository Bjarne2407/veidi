// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import type * as SessionControllerModule from "@/client/session-controller";
import { createSessionController } from "@/client/session-controller";
import { type UseProgress, useProgress } from "@/client/use-progress";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { HomeScreen } from "../_learner/home-screen";
import { resetLastChosenMinutes } from "../_learner/use-minutes";
import { SessionEntry } from "./session-entry";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/session",
}));
vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/client/auth-client", () => ({
  authClient: { useSession: vi.fn(), getSession: vi.fn() },
}));
vi.mock("@/client/session-controller", async (importActual) => {
  const actual = await importActual<typeof SessionControllerModule>();
  return { ...actual, createSessionController: vi.fn(actual.createSessionController) };
});

function signedIn(isAnonymous: boolean) {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: { user: { id: "u1", isAnonymous } },
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

beforeEach(() => {
  vi.mocked(useProgress).mockReturnValue({
    state: emptyState(),
    isLoaded: true,
    record: vi.fn(),
  } as unknown as ReturnType<typeof useProgress>);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  resetLastChosenMinutes();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const settings = (minutes: number | null) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ minutes, retention: 0.9 }))),
  );

describe("session route while loading", () => {
  const waiting = () =>
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => undefined)),
    );

  it("shows the skeleton after 300 ms while the saved minutes load", () => {
    vi.useFakeTimers();
    signedIn(false);
    waiting();
    render(<SessionEntry />);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });

  it("counts the 300 ms from the start of the route, not from the minutes phase", () => {
    vi.useFakeTimers();
    waiting();
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: true,
    } as unknown as ReturnType<typeof authClient.useSession>);
    const view = render(<SessionEntry />);
    act(() => {
      vi.advanceTimersByTime(250);
    });
    signedIn(false);
    view.rerender(<SessionEntry />);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });
});

describe("session route", () => {
  it("starts with the saved minutes, so a reload keeps the choice", async () => {
    signedIn(false);
    settings(15);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0]).toMatchObject({
      minutes: 15,
      content: CONTENT,
    });
    expect(screen.getByRole("button", { name: "Practice these" })).toBeTruthy();
  });

  it("starts with the minutes picked on home even when saving them failed", async () => {
    signedIn(false);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        init?.method === "PUT"
          ? Promise.reject(new Error("offline"))
          : Promise.resolve(Response.json({ minutes: 10, retention: 0.9 })),
      ),
    );
    const home = render(
      <HomeScreen progress={{ state: emptyState(), isLoaded: true } as UseProgress} />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "5 minutes" }));
    fireEvent.click(screen.getByRole("button", { name: /start/i }));
    expect(push).toHaveBeenCalledWith("/session");
    home.unmount();
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].minutes).toBe(5);
  });

  it("starts with an open session when that is the saved choice", async () => {
    signedIn(false);
    settings(null);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].minutes).toBeNull();
  });

  it("defaults to 10 minutes when the settings cannot be read", async () => {
    signedIn(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("no", { status: 500 }))),
    );
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].minutes).toBe(10);
  });

  it("sends a signed-out visitor home once the server confirms there is no session", async () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: false,
    } as unknown as ReturnType<typeof authClient.useSession>);
    vi.mocked(authClient.getSession).mockResolvedValue({ data: null, error: null });
    settings(10);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/");
    });
    expect(createSessionController).not.toHaveBeenCalled();
  });

  it("stays on the session right after Start, while the hook still refetches the new guest", async () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: false,
    } as unknown as ReturnType<typeof authClient.useSession>);
    vi.mocked(authClient.getSession).mockResolvedValue({
      data: { user: { id: "u1", isAnonymous: true } },
      error: null,
    });
    settings(10);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(authClient.getSession).toHaveBeenCalled();
    });
    await Promise.resolve();
    expect(replace).not.toHaveBeenCalled();
  });
});
