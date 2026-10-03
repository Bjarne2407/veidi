// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DailyOverview } from "@/server/admin/overview-daily";

import { AnswersBars } from "./answers-bars";

// jsdom has no layout, so ResponsiveContainer would measure 0 x 0 and draw nothing. This
// ResizeObserver reports a fixed 600 x 200 box; recharts itself is untouched.
class FixedSizeObserver {
  constructor(private callback: ResizeObserverCallback) {}
  observe(target: Element) {
    const contentRect = { width: 600, height: 200 } as DOMRectReadOnly;
    this.callback([{ target, contentRect } as ResizeObserverEntry], this);
  }
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal("ResizeObserver", FixedSizeObserver);

afterEach(cleanup);

// Recharts skips the rectangle of a zero-height bar, so every value here is above zero.
const DATA: DailyOverview[] = Array.from({ length: 7 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
  people: i + 1,
  right: 10 + i,
  wrong: 3 + i,
  minutes: 100 + i,
}));

const paths = (container: HTMLElement) =>
  [...container.querySelectorAll(".recharts-bar-rectangle path")].map((p) => ({
    fill: p.getAttribute("fill"),
    y: Number(p.getAttribute("y")),
  }));

describe("AnswersBars", () => {
  it("stacks a wrong bar above a right bar for each day in answers mode", () => {
    const { container } = render(<AnswersBars data={DATA} mode="answers" />);
    const bars = paths(container);
    const right = bars.filter((b) => b.fill === "var(--brand)");
    const wrong = bars.filter((b) => b.fill === "var(--wrong)");
    expect(bars).toHaveLength(14);
    expect(right).toHaveLength(7);
    expect(wrong).toHaveLength(7);
    for (const [i, r] of right.entries()) expect(wrong[i]!.y).toBeLessThan(r.y);
  });

  it("draws one brand bar per day in people mode", () => {
    const { container } = render(<AnswersBars data={DATA} mode="people" />);
    const bars = paths(container);
    expect(bars).toHaveLength(7);
    expect(bars.every((b) => b.fill === "var(--brand)")).toBe(true);
  });
});
