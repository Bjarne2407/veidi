// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { UseProgress } from "@/client/use-progress";
import type { ProgressEvent } from "@/contracts/events";
import { dayKey } from "@/domain/days";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { SessionLoop } from "./session-loop";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/session" }));
vi.mock("@/client/session-controller", () => ({ createSessionController: vi.fn() }));

const LESSON = CONTENT.units[0]?.lessons[0];
const NEW_PHRASES = LESSON?.items.filter((i) => !i.removed).length ?? -1;
const MINUTE_MS = 60_000;
// Noon: far from the 04:00 day rollover in any timezone the suite runs in.
const NOON = new Date(2026, 8, 15, 12).getTime();
const BASE = { id: "e", at: 0, offsetMin: 0 };

// A finished session: one lesson introduced, 2 answers, 3 minutes of time, practised today.
function finished(): SessionController {
  const now = Date.now();
  const state = {
    ...emptyState(),
    days: { [dayKey(now, deviceOffsetMin(now))]: { practiceMs: 3 * MINUTE_MS, fresh: 0 } },
  };
  const answer: ProgressEvent = {
    ...BASE,
    kind: "answer",
    ref: "a",
    data: { mode: "tiles", result: "ok", rating: 3, ms: 1000, answer: "a" },
  };
  const time: ProgressEvent = {
    ...BASE,
    kind: "time",
    ref: "session",
    data: { ms: 3 * MINUTE_MS },
  };
  return {
    current: () => null,
    session: () => ({ ...newSession(now, 10), lessons: LESSON ? [LESSON.id] : [] }),
    progress: () => state,
    events: () => [time, answer, answer],
  } as unknown as SessionController;
}

const progress = { state: emptyState(), isLoaded: true, record: vi.fn() } as unknown as UseProgress;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOON);
  vi.mocked(createSessionController).mockImplementation(finished);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const setup = (isGuest: boolean) =>
  render(<SessionLoop progress={progress} minutes={10} isGuest={isGuest} />);

// Shadowing comes first when the lesson has lines: click through it.
function toSummary() {
  for (let i = 0; i < (LESSON?.shadow.length ?? 0) + 1; i++) {
    if (screen.queryByRole("heading", { name: "Homseni!" })) return;
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
  }
}

const figure = (label: string) =>
  screen.getByText(label).parentElement?.querySelector(".sr-only")?.textContent;

describe("session summary", () => {
  it("shows this session's minutes, reviews, new phrases and the streak", () => {
    setup(false);
    toSummary();
    expect(figure("minutes")).toBe("3");
    expect(figure("reviews")).toBe("2");
    expect(figure("new phrases")).toBe(String(NEW_PHRASES));
    expect(screen.getByText("1-day streak")).toBeTruthy();
  });

  it("has exactly one main landmark on the shadowing card and on the summary", () => {
    setup(false);
    expect(LESSON?.shadow.length).toBeGreaterThan(0);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    toSummary();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("sends a saved user home on Done and a guest to the save prompt", () => {
    setup(false);
    toSummary();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(push).toHaveBeenLastCalledWith("/");
    cleanup();
    setup(true);
    toSummary();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(push).toHaveBeenLastCalledWith("/save");
  });

  it("starts a new session from where the last one ended on Keep going", () => {
    setup(false);
    toSummary();
    expect(createSessionController).toHaveBeenCalledTimes(1);
    const ended = vi.mocked(createSessionController).mock.results[0]?.value as SessionController;
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    expect(createSessionController).toHaveBeenCalledTimes(2);
    const second = vi.mocked(createSessionController).mock.calls[1]?.[0];
    expect(second?.progress).toBe(ended.progress());
    expect(second?.minutes).toBe(10);
  });
});
