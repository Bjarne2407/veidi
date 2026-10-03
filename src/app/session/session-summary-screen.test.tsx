// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import { kannel } from "@/client/sound";
import type { ProgressEvent } from "@/contracts/events";
import { dayKey } from "@/domain/days";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { deviceOffsetMin } from "../_learner/save-gate";
import type { Run } from "./run";
import { SessionSummaryScreen } from "./session-summary-screen";

vi.mock("@/client/sound", () => ({ kannel: { playChord: vi.fn() } }));

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
const SHEET = { name: "Put Veidi on your home screen" } as const;

const MINUTE_MS = 60_000;

// Today's practice in ms, of which this session's own time events add up to sessionMs.
function runWith(dayMs: number, sessionMs: number): Run {
  const now = Date.now();
  const offsetMin = deviceOffsetMin(now);
  const state = {
    ...emptyState(),
    days: { [dayKey(now, offsetMin)]: { practiceMs: dayMs, fresh: 0 } },
  };
  const time: ProgressEvent = {
    id: "t",
    at: now,
    offsetMin,
    kind: "time",
    ref: "session",
    data: { ms: sessionMs },
  };
  return {
    controller: {
      progress: () => state,
      events: () => [time],
      session: () => newSession(0, { kind: "lesson" }),
    } as unknown as SessionController,
    refresh: vi.fn(),
  };
}

// The petal is new in this session unless a test says otherwise.
const run = runWith(3 * MINUTE_MS, 3 * MINUTE_MS);

const setup = (r: Run = run) =>
  render(<SessionSummaryScreen run={r} onDone={vi.fn()} onKeepGoing={vi.fn()} />);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("install sheet on the session summary", () => {
  it("opens in iPhone Safari and never again after Not now", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("closes on Got it and stays closed afterwards", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("stays closed on other browsers and when the app is already installed", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_CHROME);
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });
});

describe("install sheet with blocked storage or an installed app", () => {
  it("still opens when storage throws, and closing it does not throw", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    setup();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
    expect(() => fireEvent.click(screen.getByRole("button", { name: "Not now" }))).not.toThrow();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("stays closed when Safari reports the app as standalone", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
    try {
      setup();
      expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, "standalone");
    }
  });
});

describe("end chord without a bud rect", () => {
  it("plays once when the summary opens with nothing to fly", () => {
    setup();
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
  });
});

describe("summary without a new petal", () => {
  it("plays no chord, shows the note and still opens the install sheet when the petal was earned earlier", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup(runWith(5 * MINUTE_MS, 2 * MINUTE_MS));
    expect(kannel.playChord).not.toHaveBeenCalled();
    expect(screen.getByText(/Today's petal\./)).toBeTruthy();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
  });

  it("counts a petal as new when this session's time takes the day exactly to 3 minutes", () => {
    setup(runWith(3 * MINUTE_MS, MINUTE_MS));
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[data-bloom]")).not.toBeNull();
  });

  it("counts only today's time events as this session's, across the 4 am rollover", () => {
    const base = runWith(6 * MINUTE_MS, 0);
    const now = Date.now();
    const offsetMin = deviceOffsetMin(now);
    const timeAt = (id: string, at: number): ProgressEvent => ({
      id,
      at,
      offsetMin,
      kind: "time",
      ref: "session",
      data: { ms: 2 * MINUTE_MS },
    });
    // Yesterday's event is a day earlier, so only today's 2 minutes belong to this session.
    const yesterday = timeAt("y", now - 86_400_000);
    expect(dayKey(yesterday.at, offsetMin)).not.toBe(dayKey(now, offsetMin));
    const events = [yesterday, timeAt("t", now)];
    const crossing: Run = {
      ...base,
      controller: { ...base.controller, events: () => events },
    };
    setup(crossing);
    expect(kannel.playChord).not.toHaveBeenCalled();
    expect(document.querySelector("[data-bloom]")).toBeNull();
  });

  it("says how many minutes are left, rounded up, and plays no chord when the day is short", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup(runWith(MINUTE_MS + 1, MINUTE_MS + 1));
    expect(screen.getByText("2 more minutes for today's petal.")).toBeTruthy();
    expect(kannel.playChord).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
  });
});
