// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DailyOverview } from "@/server/admin/overview-daily";

import { AnswersChart } from "./answers-chart";

// The dynamic wrapper cannot load under vitest; this one renders the real chart at once.
vi.mock("./answers-bars-loader", async () => {
  const m = await import("./answers-bars");
  return { AnswersBarsLoader: m.AnswersBars };
});

// jsdom has no layout, so the chart is drawn nowhere; the screen-reader table carries the
// numbers this test checks.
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

// 2026-09-01 on: people i, right 10 + i, wrong 2 * i, minutes 100 + i.
const DATA: DailyOverview[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
  people: i,
  right: 10 + i,
  wrong: 2 * i,
  minutes: 100 + i,
}));

function lastRow(name: string): string | undefined {
  const rows = within(screen.getByRole("table", { name })).getAllByRole("row");
  return rows[rows.length - 1]?.textContent;
}

describe("AnswersChart", () => {
  it("starts on answers with right and wrong columns and a legend", () => {
    render(<AnswersChart data={DATA} />);
    expect(screen.getByRole("heading", { name: "Answers a day, 30 days" })).toBeTruthy();
    // Each word appears twice: in the legend and as a column of the reader table.
    expect(screen.getAllByText("Right")).toHaveLength(2);
    expect(screen.getAllByText("Wrong")).toHaveLength(2);
    const table = screen.getByRole("table", { name: "Answers a day, 30 days" });
    expect(within(table).getAllByRole("row")).toHaveLength(31);
    expect(lastRow("Answers a day, 30 days")).toBe("Sep 303958");
  });

  it("switches to people", () => {
    render(<AnswersChart data={DATA} />);
    fireEvent.click(screen.getByRole("button", { name: "People" }));
    expect(screen.getByRole("heading", { name: "People a day, 30 days" })).toBeTruthy();
    expect(lastRow("People a day, 30 days")).toBe("Sep 3029");
    expect(screen.queryByText("Wrong")).toBeNull();
  });

  it("switches to minutes", () => {
    render(<AnswersChart data={DATA} />);
    fireEvent.click(screen.getByRole("button", { name: "Minutes" }));
    expect(screen.getByRole("heading", { name: "Minutes a day, 30 days" })).toBeTruthy();
    expect(lastRow("Minutes a day, 30 days")).toBe("Sep 30129");
  });
});
