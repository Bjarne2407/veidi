// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FeedbackBadge } from "./feedback-badge";
import { StreakFlower } from "./streak-flower";
import { useNudge } from "./use-nudge";
import { vibrate } from "./vibrate";

function mockMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("prefers-reduced-motion"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function NudgeBox() {
  const nudge = useNudge();
  return (
    <>
      <div data-testid="box" className={nudge.className} onAnimationEnd={nudge.onAnimationEnd} />
      <button onClick={nudge.play}>go</button>
    </>
  );
}

describe("FeedbackBadge", () => {
  it.each([false, true])("applies the pop class only without reduced motion (reduced=%s)", (r) => {
    mockMotion(r);
    const { container } = render(<FeedbackBadge state="correct" />);
    expect(container.firstElementChild?.classList.contains("animate-badge-pop")).toBe(!r);
  });

  it.each([
    ["correct", "bg-brand"],
    ["almost", "bg-almost"],
    ["wrong", "bg-wrong"],
  ] as const)("colours the %s badge %s", (state, cls) => {
    mockMotion(false);
    const { container } = render(<FeedbackBadge state={state} />);
    expect(container.firstElementChild?.classList.contains(cls)).toBe(true);
  });
});

describe("useNudge", () => {
  it("adds the nudge class on play and drops it when the animation ends", () => {
    mockMotion(false);
    render(<NudgeBox />);
    const box = screen.getByTestId("box");
    expect(box.classList.contains("animate-nudge")).toBe(false);
    fireEvent.click(screen.getByText("go"));
    expect(box.classList.contains("animate-nudge")).toBe(true);
    // jsdom has no unprefixed CSS animation support, so React listens on the webkit name.
    for (const type of ["animationend", "webkitAnimationEnd"]) {
      fireEvent(box, new Event(type, { bubbles: true }));
    }
    expect(box.classList.contains("animate-nudge")).toBe(false);
  });

  it("never adds the nudge class under reduced motion", () => {
    mockMotion(true);
    render(<NudgeBox />);
    fireEvent.click(screen.getByText("go"));
    expect(screen.getByTestId("box").classList.contains("animate-nudge")).toBe(false);
  });
});

describe("StreakFlower bloom", () => {
  it("blooms only the chosen petal, from its base", () => {
    mockMotion(false);
    render(<StreakFlower filled={4} bloomIndex={3} />);
    const blooming = document.querySelectorAll("[data-bloom]");
    expect(blooming).toHaveLength(1);
    expect(blooming[0]?.getAttribute("class")).toContain("animate-bloom");
    expect(blooming[0]?.getAttribute("class")).toContain("origin-bottom");
  });

  it("does not bloom without the prop", () => {
    mockMotion(false);
    render(<StreakFlower filled={4} />);
    expect(document.querySelector("[data-bloom]")).toBeNull();
  });

  it("does not bloom under reduced motion", () => {
    mockMotion(true);
    render(<StreakFlower filled={4} bloomIndex={3} />);
    expect(document.querySelector("[data-bloom]")).toBeNull();
    expect(document.querySelector(".animate-bloom")).toBeNull();
  });
});

describe("vibrate", () => {
  it("uses 12 ms for correct and 20-60-20 for wrong", () => {
    const spy = vi.fn();
    vi.stubGlobal("navigator", { vibrate: spy });
    vibrate("correct");
    vibrate("wrong");
    expect(spy).toHaveBeenNthCalledWith(1, 12);
    expect(spy).toHaveBeenNthCalledWith(2, [20, 60, 20]);
  });

  it("still vibrates under reduced motion", () => {
    mockMotion(true);
    const spy = vi.fn();
    vi.stubGlobal("navigator", { vibrate: spy });
    vibrate("wrong");
    expect(spy).toHaveBeenCalledOnce();
  });

  it("does nothing where navigator.vibrate is missing", () => {
    vi.stubGlobal("navigator", {});
    expect(() => {
      vibrate("correct");
    }).not.toThrow();
  });
});
