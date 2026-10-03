// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { UseProgress } from "@/client/use-progress";
import type { ProgressEvent } from "@/contracts/events";
import { dayKey } from "@/domain/days";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { AUDIO, CONTENT } from "../_learner/content";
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

// A finished session: one lesson introduced, 2 answers, `sessionMs` of time in this session,
// `dayMs` practised today in all (the earlier sessions' time included).
function finishedWith(dayMs: number, sessionMs: number): SessionController {
  const now = Date.now();
  const offsetMin = deviceOffsetMin(now);
  const state = {
    ...emptyState(),
    days: { [dayKey(now, offsetMin)]: { practiceMs: dayMs, fresh: 0 } },
  };
  const answer: ProgressEvent = {
    ...BASE,
    kind: "answer",
    ref: "a",
    data: { mode: "tiles", result: "ok", rating: 3, ms: 1000, answer: "a" },
  };
  const time: ProgressEvent = {
    ...BASE,
    at: now,
    offsetMin,
    kind: "time",
    ref: "session",
    data: { ms: sessionMs },
  };
  return {
    current: () => null,
    session: () => ({ ...newSession(now, { kind: "lesson" }), lessons: LESSON ? [LESSON.id] : [] }),
    progress: () => state,
    events: () => [time, answer, answer],
  } as unknown as SessionController;
}

// A finished session that introduced lesson 1 and answered its first phrases with `results`.
function finishedAnswering(results: ("ok" | "almost" | "wrong")[]): SessionController {
  const base = finishedWith(3 * MINUTE_MS, 3 * MINUTE_MS);
  const answers = results.map((result, n): ProgressEvent => ({
    ...BASE,
    id: `r${String(n)}`,
    kind: "answer",
    ref: LESSON?.items[n]?.id ?? "?",
    data: { mode: "tiles", result, rating: 3, ms: 1000 },
  }));
  return { ...base, events: () => answers };
}

const finished = () => finishedWith(3 * MINUTE_MS, 3 * MINUTE_MS);

const progress = { state: emptyState(), isLoaded: true, record: vi.fn() } as unknown as UseProgress;

beforeEach(() => {
  vi.mocked(createSessionController).mockReset();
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
  render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={isGuest} />);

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

  it("starts a new lesson from where the last one ended on Keep going", () => {
    setup(false);
    toSummary();
    expect(createSessionController).toHaveBeenCalledTimes(1);
    const ended = vi.mocked(createSessionController).mock.results[0]?.value as SessionController;
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    expect(createSessionController).toHaveBeenCalledTimes(2);
    const second = vi.mocked(createSessionController).mock.calls[1]?.[0];
    expect(second?.progress).toBe(ended.progress());
    // The ended progress has no lesson introduced, so the next one is there to start.
    expect(second?.kind).toEqual({ kind: "lesson" });
  });
});

describe("what you can now say, before the summary", () => {
  const made: string[] = [];
  class FakeAudio extends EventTarget {
    playbackRate = 1;
    constructor(readonly src: string) {
      super();
      made.push(src);
    }
    play = () => Promise.resolve();
    pause = vi.fn();
  }
  const shadowDone = () => {
    for (let i = 0; i < (LESSON?.shadow.length ?? 0); i++) {
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
    }
  };
  const region = () => screen.queryByRole("region", { name: "You can now say" });

  beforeEach(() => {
    made.length = 0;
    vi.stubGlobal("Audio", FakeAudio);
  });

  it("lists the phrases answered right after the shadowing, plays one on a tap, and Continue leads to the summary", () => {
    vi.mocked(createSessionController).mockImplementation(() =>
      finishedAnswering(["ok", "wrong", "almost"]),
    );
    setup(false);
    expect(region()).toBeNull();
    shadowDone();
    made.length = 0;
    const shown = region();
    expect(shown).not.toBeNull();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    const [first, , third] = LESSON?.items ?? [];
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining(first?.et ?? "?"),
      expect.stringContaining(third?.et ?? "?"),
    ]);
    fireEvent.click(within(rows[1]!).getByRole("button", { name: /^Play / }));
    expect(made).toEqual([AUDIO[third?.et ?? "?"]]);
    expect(screen.queryByRole("heading", { name: "Homseni!" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(region()).toBeNull();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });

  it("goes straight to the summary when every card of the lesson was wrong", () => {
    vi.mocked(createSessionController).mockImplementation(() =>
      finishedAnswering(["wrong", "wrong"]),
    );
    setup(false);
    shadowDone();
    expect(region()).toBeNull();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });

  it("goes straight to the summary when no card of the lesson was reached", () => {
    vi.mocked(createSessionController).mockImplementation(() => finishedAnswering([]));
    setup(false);
    shadowDone();
    expect(region()).toBeNull();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });

  it("goes straight to the summary in a session without a new lesson", () => {
    vi.mocked(createSessionController).mockImplementation(() => {
      const base = finishedAnswering(["ok", "ok"]);
      return { ...base, session: () => newSession(Date.now(), { kind: "lesson" }) };
    });
    setup(false);
    for (const button of screen.queryAllByRole("button", { name: "Done" })) fireEvent.click(button);
    expect(region()).toBeNull();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
  });
});

describe("the petal on the summary", () => {
  it("shows no flight and no bloom in a second round on a day that already has its petal", () => {
    vi.mocked(createSessionController)
      .mockImplementationOnce(() => finishedWith(3 * MINUTE_MS, 3 * MINUTE_MS))
      .mockImplementationOnce(() => finishedWith(5 * MINUTE_MS, 2 * MINUTE_MS));
    setup(false);
    toSummary();
    expect(document.querySelector("[data-bloom]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    toSummary();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
    expect(document.querySelector("[data-flyer]")).toBeNull();
    expect(document.querySelector("[data-bloom]")).toBeNull();
  });

  it.each([
    [MINUTE_MS, "2 more minutes for today's petal."],
    [30_000, "3 more minutes for today's petal."],
    [150_000, "1 more minute for today's petal."],
  ])("after a first session of %i ms says: %s", (ms, note) => {
    vi.mocked(createSessionController).mockImplementation(() => finishedWith(ms, ms));
    setup(false);
    toSummary();
    expect(screen.getByText(note)).toBeTruthy();
    expect(screen.getByText("0-day streak")).toBeTruthy();
  });

  it("blooms the petal in the second of two 2-minute sessions on one day", () => {
    vi.mocked(createSessionController)
      .mockImplementationOnce(() => finishedWith(2 * MINUTE_MS, 2 * MINUTE_MS))
      .mockImplementationOnce(() => finishedWith(4 * MINUTE_MS, 2 * MINUTE_MS));
    setup(false);
    toSummary();
    expect(screen.getByText("1 more minute for today's petal.")).toBeTruthy();
    expect(document.querySelector("[data-bloom]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    toSummary();
    expect(document.querySelector("[data-bloom]")).not.toBeNull();
    expect(screen.getByText("1-day streak")).toBeTruthy();
  });
});
