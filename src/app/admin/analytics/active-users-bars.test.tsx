// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DailyActiveUsers } from "@/server/admin/analytics";

import { ActiveUsersBars } from "./active-users-bars";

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

// 30 days, 2026-08-19 through 2026-09-17; users = 0, 1, 2 ... with a gap on day 5.
const DATA: DailyActiveUsers[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 7, 19 + i)).toISOString().slice(0, 10),
  users: i === 5 ? 0 : i + 1,
}));

describe("ActiveUsersBars", () => {
  it("names the chart for assistive technology", () => {
    render(<ActiveUsersBars data={DATA} />);
    expect(screen.getByRole("img", { name: "Daily active users, 30 days" })).toBeTruthy();
  });

  it("gives the numbers as a table with one row per day", () => {
    render(<ActiveUsersBars data={DATA} />);
    const table = screen.getByRole("table", { name: "Daily active users, 30 days" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(30);
    expect(rows[0]?.textContent).toBe("Aug 191");
    expect(rows[5]?.textContent).toBe("Aug 240");
    expect(rows[13]?.textContent).toBe("Sep 114");
    expect(rows[29]?.textContent).toBe("Sep 1730");
  });

  it("draws one bar per day", () => {
    // Recharts skips the rectangle of a zero-height bar, so draw the fixture without its zero.
    const nonZero = DATA.map((row) => ({ ...row, users: row.users + 1 }));
    const { container } = render(<ActiveUsersBars data={nonZero} />);
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(30);
  });

  it("colours the bars with the brand token", () => {
    const { container } = render(<ActiveUsersBars data={DATA} />);
    const path = container.querySelector(".recharts-bar-rectangle path");
    expect(path?.getAttribute("fill")).toBe("var(--brand)");
  });

  it("marks only a few days on the x axis", () => {
    const { container } = render(<ActiveUsersBars data={DATA} />);
    // jsdom does not lay the tick labels out, so this counts the ticks, not their text.
    expect(
      container.querySelectorAll(".recharts-xAxis .recharts-cartesian-axis-tick"),
    ).toHaveLength(5);
  });
});
