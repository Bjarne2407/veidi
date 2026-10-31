// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import type * as SessionControllerModule from "@/client/session-controller";
import { createSessionController } from "@/client/session-controller";
import { useProgress } from "@/client/use-progress";
import type { ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { SessionEntry } from "./session-entry";

const push = vi.fn();
const replace = vi.fn();
const query = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/session",
  useSearchParams: () => new URLSearchParams(query.search),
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

function loaded(state: ProgressState, syncState: "idle" | "halted" = "idle") {
  vi.mocked(useProgress).mockReturnValue({
    state,
    isLoaded: true,
    status: { state: syncState, pending: 0 },
    record: vi.fn(),
  } as unknown as ReturnType<typeof useProgress>);
}

beforeEach(() => {
  query.search = "";
  loaded(emptyState());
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

describe("session route while loading", () => {
  it("shows the skeleton after 300 ms while the sign-in is still checked", () => {
    vi.useFakeTimers();
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: true,
    } as unknown as ReturnType<typeof authClient.useSession>);
    render(<SessionEntry />);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });
});

describe("session route", () => {
  it("starts a new lesson when the URL names no kind and one is available", async () => {
    signedIn(false);
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0]).toMatchObject({
      kind: { kind: "lesson" },
      content: CONTENT,
    });
    expect(screen.getByRole("region", { name: "New lesson" })).toBeTruthy();
  });

  it("starts the kind the URL names", async () => {
    signedIn(true);
    query.search = "kind=review";
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].kind).toEqual({ kind: "review" });
  });

  it("starts a practice of the lesson the URL names once it is introduced", async () => {
    const lesson = CONTENT.units[0]!.lessons[0]!.id;
    signedIn(false);
    loaded({ ...emptyState(), lessons: { [lesson]: "2026-09-01" } });
    query.search = `kind=practice&lesson=${lesson}`;
    render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].kind).toEqual({
      kind: "practice",
      lessonId: lesson,
    });
  });

  it("sends a signed-out visitor home once the server confirms there is no session", async () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: false,
    } as unknown as ReturnType<typeof authClient.useSession>);
    vi.mocked(authClient.getSession).mockResolvedValue({ data: null, error: null });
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
    render(<SessionEntry />);
    await waitFor(() => {
      expect(authClient.getSession).toHaveBeenCalled();
    });
    await Promise.resolve();
    expect(replace).not.toHaveBeenCalled();
  });
});

// Every lesson of unit 1 introduced: its gate test is due.
const unit1Done = (): ProgressState => ({
  ...emptyState(),
  lessons: Object.fromEntries(CONTENT.units[0]!.lessons.map((l) => [l.id, "2026-09-01"])),
});

const today = () => dayKey(Date.now(), deviceOffsetMin(Date.now()));

describe("session route, a unit test's intro", () => {
  const unit1 = CONTENT.units[0]!;

  beforeEach(() => {
    loaded(unit1Done());
  });

  it("shows the gate intro instead of starting the test, with the unit's title", async () => {
    signedIn(false);
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    render(<SessionEntry />);
    expect(await screen.findByText("Unit 1 test")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: unit1.title })).toBeTruthy();
    expect(createSessionController).not.toHaveBeenCalled();
  });

  it("starts the test from Start the test, by replacing the address without the intro", async () => {
    signedIn(false);
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    render(<SessionEntry />);
    fireEvent.click(await screen.findByRole("button", { name: "Start the test" }));
    expect(replace).toHaveBeenCalledWith("/session?kind=test&unit=1&mode=gate");
  });

  it("starts the session once the address has no intro", async () => {
    signedIn(false);
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    const { rerender } = render(<SessionEntry />);
    await screen.findByRole("button", { name: "Start the test" });
    query.search = "kind=test&unit=1&mode=gate";
    rerender(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    expect(vi.mocked(createSessionController).mock.calls[0]?.[0].kind).toEqual({
      kind: "test",
      unit: 1,
      mode: "gate",
    });
  });

  it("shows the test-out intro and sends its back icon to Progress when it came from there", async () => {
    signedIn(false);
    query.search = "kind=test&unit=2&mode=out&intro=1&from=progress";
    render(<SessionEntry />);
    expect(await screen.findByText("Test out")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    expect(push).toHaveBeenCalledWith("/progress");
  });

  it("sends the back icon home without a from", async () => {
    signedIn(false);
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    render(<SessionEntry />);
    fireEvent.click(await screen.findByRole("button", { name: "Home" }));
    expect(push).toHaveBeenCalledWith("/");
  });
});

describe("session route, a unit test that is not offered", () => {
  it("sends a passed unit's test link home without starting the test", async () => {
    signedIn(false);
    loaded({ ...unit1Done(), tests: { "1": { lastDay: "2026-09-02", passed: true } } });
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    render(<SessionEntry />);
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/");
    });
    expect(screen.queryByText("Unit 1 test")).toBeNull();
    expect(createSessionController).not.toHaveBeenCalled();
  });

  it("sends a test-out already tried today home", async () => {
    signedIn(false);
    loaded({ ...emptyState(), tests: { "2": { lastDay: today(), passed: false } } });
    query.search = "kind=test&unit=2&mode=out";
    render(<SessionEntry />);
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/");
    });
    expect(createSessionController).not.toHaveBeenCalled();
  });

  it("sends a gate link home while the unit's lessons are not all in", async () => {
    signedIn(false);
    loaded(emptyState());
    query.search = "kind=test&unit=2&mode=gate";
    render(<SessionEntry />);
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/");
    });
    expect(createSessionController).not.toHaveBeenCalled();
  });

  it("waits for progress to load before judging the link", () => {
    signedIn(false);
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: false,
      record: vi.fn(),
    } as unknown as ReturnType<typeof useProgress>);
    query.search = "kind=test&unit=1&mode=gate&intro=1";
    render(<SessionEntry />);
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps a test on screen once it is finished, though it is no longer offered", async () => {
    signedIn(false);
    loaded(unit1Done());
    query.search = "kind=test&unit=1&mode=gate";
    const { rerender } = render(<SessionEntry />);
    await waitFor(() => {
      expect(createSessionController).toHaveBeenCalledTimes(1);
    });
    loaded({ ...unit1Done(), tests: { "1": { lastDay: today(), passed: true } } });
    rerender(<SessionEntry />);
    await Promise.resolve();
    expect(replace).not.toHaveBeenCalled();
    expect(createSessionController).toHaveBeenCalledTimes(1);
    expect(screen.getAllByLabelText("0 of 20").length).toBeGreaterThan(0);
  });
});

describe("session route: the sync line", () => {
  it("shows the log-in line to a saved user whose sync is halted", () => {
    signedIn(false);
    loaded(emptyState(), "halted");
    render(<SessionEntry />);
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it("shows no line to a guest whose sync is halted", () => {
    signedIn(true);
    loaded(emptyState(), "halted");
    render(<SessionEntry />);
    expect(screen.queryByText(/Not saved/)).toBeNull();
  });
});
