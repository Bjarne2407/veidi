// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { DailyOverview } from "@/server/admin/overview-daily";
import type { PeopleOverview } from "@/server/admin/overview-people";

import { OverviewTiles } from "./overview-tiles";

afterEach(cleanup);

// 30 days ending Friday 2026-10-30; the row 7 days earlier is Friday 2026-10-23.
function daily(today: Partial<DailyOverview>, weekAgo: Partial<DailyOverview>): DailyOverview[] {
  const rows = Array.from({ length: 30 }, (_, i): DailyOverview => {
    const day = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
    // Rows 0 to 15 differ from rows 16 to 29, so a sparkline of the wrong rows shows.
    return i < 16
      ? { day, people: 50, right: 1, wrong: 0, minutes: 1 }
      : { day, people: i - 15, right: 1, wrong: 0, minutes: 1 };
  });
  Object.assign(rows[29] ?? {}, today);
  Object.assign(rows[22] ?? {}, weekAgo);
  return rows;
}

const PEOPLE: PeopleOverview = {
  total: 31,
  joinedThisWeek: 4,
  running: Array.from({ length: 14 }, (_, i) => (i % 2 === 0 ? 10 : 30 - i)),
};

function tile(label: string): HTMLElement {
  const el = screen.getByText(label).closest("dl")?.parentElement;
  if (!el) throw new Error("no tile");
  return el;
}

describe("OverviewTiles", () => {
  it("says up from last week's count with that day's weekday", () => {
    render(<OverviewTiles daily={daily({ people: 9 }, { people: 6 })} people={PEOPLE} />);
    expect(tile("Active today").textContent).toContain("9");
    expect(tile("Active today").textContent).toContain("up from 6 last Friday");
  });

  it("says down from last week's count", () => {
    render(<OverviewTiles daily={daily({ minutes: 3 }, { minutes: 12 })} people={PEOPLE} />);
    expect(tile("Minutes today").textContent).toContain("down from 12 last Friday");
  });

  it("says same as last weekday when the counts are equal", () => {
    render(<OverviewTiles daily={daily({ people: 5 }, { people: 5 })} people={PEOPLE} />);
    expect(tile("Active today").textContent).toContain("same as last Friday");
  });

  it("gives the share right as a whole percent", () => {
    render(<OverviewTiles daily={daily({ right: 2, wrong: 1 }, {})} people={PEOPLE} />);
    expect(tile("Answers today").textContent).toContain("3");
    expect(tile("Answers today").textContent).toContain("67% right");
  });

  it("says no answers yet at zero answers", () => {
    render(<OverviewTiles daily={daily({ right: 0, wrong: 0 }, {})} people={PEOPLE} />);
    expect(tile("Answers today").textContent).toContain("No answers yet");
  });

  it("shows the people total and how many joined this week", () => {
    render(<OverviewTiles daily={daily({}, {})} people={PEOPLE} />);
    expect(tile("People").textContent).toContain("31");
    expect(tile("People").textContent).toContain("4 joined this week");
  });

  it("draws a sparkline of 14 points in each tile, hidden below lg", () => {
    const { container } = render(<OverviewTiles daily={daily({}, {})} people={PEOPLE} />);
    const lines = container.querySelectorAll("polyline");
    expect(lines).toHaveLength(4);
    expect(lines[0]?.getAttribute("points")?.split(" ")).toHaveLength(14);
    expect(lines[0]?.closest("svg")?.getAttribute("class")).toContain("hidden lg:block");
  });

  it("draws the Active today sparkline from the last 14 days and the People one from the running totals", () => {
    const { container } = render(<OverviewTiles daily={daily({}, {})} people={PEOPLE} />);
    const lines = container.querySelectorAll("polyline");
    const plot = (series: number[]) => {
      const max = Math.max(...series);
      return series.map((v, i) => `${(i / 13) * 76 + 2},${26 - (v / max) * 22}`).join(" ");
    };
    // Rows 16 to 29 hold people 1 to 14; rows 0 to 15 hold 50, which would show as a flat top.
    expect(lines[0]?.getAttribute("points")).toBe(
      plot(Array.from({ length: 14 }, (_, i) => i + 1)),
    );
    expect(lines[3]?.getAttribute("points")).toBe(plot(PEOPLE.running));
  });

  it("keeps svg and comparison line outside a definition list that holds only div groups", () => {
    const { container } = render(<OverviewTiles daily={daily({}, {})} people={PEOPLE} />);
    const lists = container.querySelectorAll("dl");
    expect(lists).toHaveLength(4);
    for (const dl of lists) {
      for (const child of dl.children) {
        expect(child.tagName).toBe("DIV");
        expect(Array.from(child.children).map((c) => c.tagName)).toEqual(["DT", "DD"]);
      }
      expect(dl.querySelector("svg, small")).toBeNull();
      expect(dl.parentElement?.querySelector(":scope > svg")).toBeTruthy();
      expect(dl.parentElement?.querySelector(":scope > small")).toBeTruthy();
    }
  });
});
