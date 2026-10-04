// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SessionSummary, type SessionSummaryProps } from "./session-summary";

function mockMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const props: SessionSummaryProps = {
  streakDays: 4,
  petalsThisWeek: 4,
  minutes: 10,
  reviews: 18,
  newPhrases: 4,
  onDone: vi.fn(),
  onKeepGoing: vi.fn(),
};

// Indices of the blooming petals within the streak flower (the one labelled "n of 7 petals").
const blooming = () =>
  [...screen.getByLabelText(/of 7 petals/).querySelectorAll("[data-petal]")].flatMap((el, i) =>
    el.hasAttribute("data-bloom") ? [i] : [],
  );

const ticking = (container: HTMLElement) =>
  [...container.querySelectorAll("b[aria-hidden='true']")].map((b) => b.textContent);

describe("SessionSummary", () => {
  it("tucks the floe 4px up under the penguin feet", () => {
    mockMotion(true);
    const { container } = render(<SessionSummary {...props} />);
    expect(container.querySelector("div.rounded-\\[50\\%\\]")?.className).toContain("-mt-1 ");
  });

  it("renders the headline, streak copy and actions", () => {
    mockMotion(true);
    render(<SessionSummary {...props} />);
    expect(screen.getByRole("heading", { level: 1, name: "Homseni!" })).toBeTruthy();
    expect(screen.getByText("Until tomorrow. That's today done.")).toBeTruthy();
    expect(screen.getByText("4-day streak")).toBeTruthy();
    expect(screen.getByText("Today's petal. 3 more for a full week.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Veidi veel? Keep going" })).toBeTruthy();
  });

  it("has no Keep going when there is nothing to keep going with", () => {
    mockMotion(true);
    const { onKeepGoing: _, ...rest } = props;
    render(<SessionSummary {...rest} />);
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Keep going/ })).toBeNull();
  });

  it("says 1-day streak in the singular", () => {
    mockMotion(true);
    render(<SessionSummary {...props} streakDays={1} petalsThisWeek={1} />);
    expect(screen.getByText("1-day streak")).toBeTruthy();
    expect(screen.getByText("Today's petal. 6 more for a full week.")).toBeTruthy();
  });

  it("keeps the count of petals left on petal 6", () => {
    mockMotion(true);
    render(<SessionSummary {...props} petalsThisWeek={6} />);
    expect(screen.getByText("Today's petal. 1 more for a full week.")).toBeTruthy();
  });

  it("celebrates the full week on petal 7", () => {
    mockMotion(true);
    render(<SessionSummary {...props} petalsThisWeek={7} />);
    expect(screen.getByText("Täis nädal! A whole week, a whole flower.")).toBeTruthy();
  });

  it("clamps petals above seven to a full week", () => {
    mockMotion(true);
    render(<SessionSummary {...props} petalsThisWeek={9} />);
    expect(screen.getByText("Täis nädal! A whole week, a whole flower.")).toBeTruthy();
  });

  it("blooms today's petal and counts the day when the petal is new", () => {
    mockMotion(false);
    render(<SessionSummary {...props} petal={{ kind: "now" }} />);
    expect(blooming()).toEqual([3]);
    expect(screen.getByText("4-day streak")).toBeTruthy();
    expect(screen.getByText("Today's petal. 3 more for a full week.")).toBeTruthy();
  });

  it("shows today's petal and the count without a bloom when the petal was there already", () => {
    mockMotion(false);
    const { container } = render(<SessionSummary {...props} petal={{ kind: "earlier" }} />);
    expect(container.querySelector("[data-bloom]")).toBeNull();
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(screen.getByLabelText("4 of 7 petals")).toBeTruthy();
    expect(screen.getByText("4-day streak")).toBeTruthy();
    expect(screen.getByText("Today's petal. 3 more for a full week.")).toBeTruthy();
  });

  it("says only Until tomorrow when today's petal is not earned", () => {
    mockMotion(true);
    render(<SessionSummary {...props} petal={{ kind: "none", minutesLeft: 2 }} />);
    expect(screen.getByText("Until tomorrow.")).toBeTruthy();
    expect(screen.queryByText(/That's today done/)).toBeNull();
  });

  it("keeps the full second line when the petal is new or was there already", () => {
    mockMotion(true);
    render(<SessionSummary {...props} petal={{ kind: "now" }} />);
    expect(screen.getByText("Until tomorrow. That's today done.")).toBeTruthy();
    cleanup();
    render(<SessionSummary {...props} petal={{ kind: "earlier" }} />);
    expect(screen.getByText("Until tomorrow. That's today done.")).toBeTruthy();
  });

  it("celebrates the full week without a bloom when the seventh petal was there already", () => {
    mockMotion(false);
    const { container } = render(
      <SessionSummary {...props} petalsThisWeek={7} petal={{ kind: "earlier" }} />,
    );
    expect(container.querySelector("[data-bloom]")).toBeNull();
    expect(screen.getByText("Täis nädal! A whole week, a whole flower.")).toBeTruthy();
  });

  it("shows the flower without today and the minutes left when the petal is not earned", () => {
    mockMotion(false);
    const { container } = render(
      <SessionSummary
        {...props}
        streakDays={3}
        petalsThisWeek={3}
        petal={{ kind: "none", minutesLeft: 2 }}
      />,
    );
    expect(container.querySelector("[data-bloom]")).toBeNull();
    expect(screen.getByLabelText("3 of 7 petals")).toBeTruthy();
    expect(screen.getByText("3-day streak")).toBeTruthy();
    expect(screen.getByText("2 more minutes for today's petal.")).toBeTruthy();
  });

  it("says 1 more minute in the singular and allows a flower with no petals", () => {
    mockMotion(false);
    render(
      <SessionSummary
        {...props}
        streakDays={0}
        petalsThisWeek={0}
        petal={{ kind: "none", minutesLeft: 1 }}
      />,
    );
    expect(screen.queryByText(/-day streak/)).toBeNull();
    expect(screen.getByLabelText("0 of 7 petals")).toBeTruthy();
    expect(screen.getByText("1 more minute for today's petal.")).toBeTruthy();
  });

  it("leaves out the streak count at 0 and keeps the petal note", () => {
    mockMotion(true);
    render(
      <SessionSummary
        {...props}
        streakDays={0}
        petalsThisWeek={0}
        petal={{ kind: "none", minutesLeft: 2 }}
      />,
    );
    expect(screen.queryByText(/-day streak/)).toBeNull();
    expect(screen.getByText("2 more minutes for today's petal.")).toBeTruthy();
  });

  it("calls the handlers for Done and Keep going", () => {
    mockMotion(true);
    const onDone = vi.fn();
    const onKeepGoing = vi.fn();
    render(<SessionSummary {...props} onDone={onDone} onKeepGoing={onKeepGoing} />);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onKeepGoing).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Veidi veel? Keep going" }));
    expect(onKeepGoing).toHaveBeenCalledTimes(1);
  });

  it("shows the final numbers at once under reduced motion, with no bloom", () => {
    mockMotion(true);
    const { container } = render(<SessionSummary {...props} />);
    expect(ticking(container)).toEqual(["10", "18", "4"]);
    expect(container.querySelector(".animate-bloom")).toBeNull();
  });

  it("counts up from zero to the final numbers with motion, and blooms today's petal", () => {
    mockMotion(false);
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    const { container } = render(<SessionSummary {...props} />);
    expect(ticking(container)).toEqual(["0", "0", "0"]);
    expect(container.querySelector(".animate-bloom")).not.toBeNull();
    expect(blooming()).toEqual([3]);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    const mid = ticking(container).map(Number);
    expect(mid[1]).toBeGreaterThan(0);
    expect(mid[1]).toBeLessThan(18);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(ticking(container)).toEqual(["10", "18", "4"]);
  });

  it("gives screen readers the final numbers, not the ticking ones", () => {
    mockMotion(false);
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    const { container } = render(<SessionSummary {...props} />);
    const sr = [...container.querySelectorAll(".sr-only")].map((e) => e.textContent);
    expect(sr).toEqual(["10", "18", "4"]);
  });
});
