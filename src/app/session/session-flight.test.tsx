// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import { kannel } from "@/client/sound";
import type { UseProgress } from "@/client/use-progress";
import type { ProgressEvent } from "@/contracts/events";
import { dayKey } from "@/domain/days";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { practiseLesson } from "./lesson-intro.fixtures";
import { SessionLoop } from "./session-loop";
import { useBudRect } from "./use-bud-rect";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/session" }));
vi.mock("@/client/session-controller", () => ({ createSessionController: vi.fn() }));
vi.mock("@/client/sound", () => ({
  kannel: { playChord: vi.fn(), unlock: vi.fn() },
  setSoundEnabled: vi.fn(),
}));

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const SHEET = { name: "Put Veidi on your home screen" } as const;
const BUD = { left: 12, top: 20, width: 34, height: 34 };
const LESSON = CONTENT.units[0]?.lessons[0];

// One lesson to practise, then the end. No shadowing lines, so the summary follows directly.
function oneStep(dayMs = 180_000, sessionMs = 180_000): SessionController {
  let done = false;
  const now = Date.now();
  // 3 minutes practised today, all of it in this session: the petal is new, the streak one day.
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
    current: () => (done || !LESSON ? null : { kind: "lesson", lesson: LESSON }),
    completeLesson: () => {
      done = true;
    },
    session: () => ({ ...newSession(Date.now(), { kind: "lesson" }), lessons: [] }),
    progress: () => state,
    events: () => [time],
  } as unknown as SessionController;
}

const progress = { state: emptyState(), isLoaded: true, record: vi.fn() } as unknown as UseProgress;

const animate = vi.fn();
let finish: () => void = () => undefined;

function mockMotion(reduce: boolean) {
  // Only the reduced-motion query matches: the app is not installed (display-mode: standalone).
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduced-motion"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(createSessionController).mockImplementation(() => oneStep());
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
  vi.spyOn(SVGSVGElement.prototype, "getBoundingClientRect").mockReturnValue({
    ...BUD,
    right: BUD.left + BUD.width,
    bottom: BUD.top + BUD.height,
    x: BUD.left,
    y: BUD.top,
    toJSON: () => ({}),
  });
  animate.mockReset();
  animate.mockImplementation(() => ({
    finished: new Promise<void>((resolve) => {
      finish = resolve;
    }),
    cancel: vi.fn(),
  }));
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animate,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

function toSummary() {
  render(<SessionLoop progress={progress} kind={{ kind: "lesson" }} isGuest={false} />);
  practiseLesson();
}

describe("session end flight", () => {
  it("flies the bud from the meter, holds today's state until it lands, then plays the chord once", async () => {
    mockMotion(false);
    toSummary();
    const flyer = document.querySelector<HTMLElement>("[data-flyer]");
    expect(flyer).not.toBeNull();
    expect(flyer?.style.left).toBe("12px");
    expect(flyer?.style.top).toBe("20px");
    expect(screen.getByText("Here comes today's petal.")).toBeTruthy();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    expect(kannel.playChord).not.toHaveBeenCalled();

    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(document.querySelector("[data-flyer]")).toBeNull();
    expect(screen.getByText("Today's petal. 6 more for a full week.")).toBeTruthy();
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
  });

  it("keeps the last good rect when a later measure finds the bud hidden", () => {
    const { result } = renderHook(() => useBudRect());
    act(() => {
      result.current.budRef(document.createElementNS("http://www.w3.org/2000/svg", "svg"));
      result.current.measure();
    });
    expect(result.current.lastRect()).toMatchObject({ left: 12, top: 20 });
    vi.spyOn(SVGSVGElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      right: 0,
      bottom: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    act(() => {
      result.current.measure();
    });
    expect(result.current.lastRect()).toMatchObject({ left: 12, top: 20, width: 34, height: 34 });
  });

  it("shows today's state and the install sheet at once under reduced motion, and still plays the chord once", async () => {
    mockMotion(true);
    toSummary();
    expect(document.querySelector("[data-flyer]")).toBeNull();
    expect(animate).not.toHaveBeenCalled();
    expect(screen.getByText("Today's petal. 6 more for a full week.")).toBeTruthy();
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("dialog", SHEET)).toBeTruthy();
  });

  it("gives a second round on a day that already has its petal no flight, no bloom and no chord", async () => {
    mockMotion(false);
    toSummary();
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    vi.mocked(createSessionController).mockImplementation(() => oneStep(300_000, 120_000));
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    practiseLesson();
    expect(screen.getByRole("heading", { name: "Homseni!" })).toBeTruthy();
    expect(document.querySelector("[data-flyer]")).toBeNull();
    expect(document.querySelector("[data-bloom]")).toBeNull();
    expect(animate).toHaveBeenCalledTimes(1);
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
  });

  it("gives Keep going its own flight from the next round's meter", async () => {
    mockMotion(false);
    toSummary();
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    practiseLesson();
    expect(document.querySelector("[data-flyer]")).not.toBeNull();
    expect(animate).toHaveBeenCalledTimes(2);
  });
});
