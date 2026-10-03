// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SessionSummary, type SessionSummaryProps } from "./session-summary";

function mockMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

const animate = vi.fn();
let finish: () => void = () => undefined;
let fail: () => void = () => undefined;

beforeEach(() => {
  animate.mockReset();
  animate.mockImplementation(() => ({
    finished: new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = () => {
        reject(new DOMException("cancelled", "AbortError"));
      };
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
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

const flightFrom = { left: 10, top: 10, width: 34, height: 34 };
const base: SessionSummaryProps = {
  streakDays: 4,
  petalsThisWeek: 4,
  minutes: 10,
  reviews: 18,
  newPhrases: 4,
  onDone: vi.fn(),
  onKeepGoing: vi.fn(),
};

const days = (c: HTMLElement) => c.querySelector("[data-days]");
const flower = () =>
  document.querySelector("svg[aria-label$='of 7 petals']")?.getAttribute("aria-label");

describe("SessionSummary flight", () => {
  it("updates in place under reduced motion and still calls onLand once", () => {
    mockMotion(true);
    const onLand = vi.fn();
    const { container } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    expect(days(container)?.textContent).toBe("4");
    expect(screen.getByText("Today's petal. 3 more for a full week.")).toBeTruthy();
    expect(screen.queryByText("Here comes today's petal.")).toBeNull();
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(days(container)?.className ?? "").not.toContain("animate-badge-pop");
    expect(animate).not.toHaveBeenCalled();
    expect(onLand).toHaveBeenCalledTimes(1);
  });

  it("flies the bud, then shows today's state, pops the count and calls onLand", async () => {
    mockMotion(false);
    const onLand = vi.fn();
    const { container } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    expect(days(container)?.textContent).toBe("3");
    expect(screen.getByText("Here comes today's petal.")).toBeTruthy();
    expect(flower()).toBe("3 of 7 petals");
    expect(container.querySelector("[data-flyer]")).not.toBeNull();
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0]?.[1]).toEqual({
      duration: 1100,
      delay: 350,
      easing: "cubic-bezier(.45,0,.2,1)",
      fill: "both",
    });
    expect(onLand).not.toHaveBeenCalled();

    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(days(container)?.textContent).toBe("4");
    expect(days(container)?.className).toContain("animate-badge-pop");
    expect(screen.getByText("Today's petal. 3 more for a full week.")).toBeTruthy();
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(flower()).toBe("4 of 7 petals");
    expect(onLand).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["earned earlier", { kind: "earlier" }],
    ["not earned", { kind: "none", minutesLeft: 2 }],
  ] as const)("does not fly, bloom or call onLand when the petal is %s", (_name, petal) => {
    mockMotion(false);
    const onLand = vi.fn();
    const { container } = render(
      <SessionSummary {...base} petal={petal} flightFrom={flightFrom} onLand={onLand} />,
    );
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(container.querySelector("[data-bloom]")).toBeNull();
    expect(days(container)).toBeNull();
    expect(screen.queryByText("Here comes today's petal.")).toBeNull();
    expect(animate).not.toHaveBeenCalled();
    expect(onLand).not.toHaveBeenCalled();
  });

  it("does not restart the flight or fire onLand twice when the parent passes an equal rect", async () => {
    mockMotion(false);
    const onLand = vi.fn();
    const { rerender } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    rerender(<SessionSummary {...base} flightFrom={{ ...flightFrom }} onLand={onLand} />);
    expect(animate).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    rerender(<SessionSummary {...base} flightFrom={{ ...flightFrom }} onLand={onLand} />);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(onLand).toHaveBeenCalledTimes(1);
  });

  it("fires onLand once across equal rects under reduced motion", () => {
    mockMotion(true);
    const onLand = vi.fn();
    const { rerender } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    rerender(<SessionSummary {...base} flightFrom={{ ...flightFrom }} onLand={onLand} />);
    expect(onLand).toHaveBeenCalledTimes(1);
    expect(animate).not.toHaveBeenCalled();
  });

  it("shows today's state and calls onLand once when the browser cancels the animation", async () => {
    mockMotion(false);
    const onLand = vi.fn();
    const { container } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    expect(days(container)?.textContent).toBe("3");
    await act(async () => {
      fail();
      await Promise.resolve();
    });
    expect(days(container)?.textContent).toBe("4");
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(onLand).toHaveBeenCalledTimes(1);
  });

  it("goes from 0-day to 1-day on the first session ever", async () => {
    mockMotion(false);
    const { container } = render(
      <SessionSummary {...base} streakDays={1} petalsThisWeek={1} flightFrom={flightFrom} />,
    );
    expect(days(container)?.textContent).toBe("0");
    expect(container.textContent).toContain("0-day streak");
    expect(flower()).toBe("0 of 7 petals");
    expect(screen.getByText("Here comes today's petal.")).toBeTruthy();
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("1-day streak");
    expect(flower()).toBe("1 of 7 petals");
    expect(screen.getByText("Today's petal. 6 more for a full week.")).toBeTruthy();
  });

  it("does not call onLand when unmounted before the bud lands", async () => {
    mockMotion(false);
    const onLand = vi.fn();
    const { unmount } = render(
      <SessionSummary {...base} flightFrom={flightFrom} onLand={onLand} />,
    );
    unmount();
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(onLand).not.toHaveBeenCalled();
  });

  it("shows today's state at once and does not animate without flightFrom", () => {
    mockMotion(false);
    const onLand = vi.fn();
    const { container } = render(<SessionSummary {...base} onLand={onLand} />);
    expect(screen.getByText("4-day streak")).toBeTruthy();
    expect(screen.queryByText("Here comes today's petal.")).toBeNull();
    expect(container.querySelector("[data-flyer]")).toBeNull();
    expect(animate).not.toHaveBeenCalled();
    expect(onLand).toHaveBeenCalledTimes(1);
  });
});
