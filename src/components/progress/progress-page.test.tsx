// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

import { brokenStreak, dayOne, returningLearner } from "./__fixtures__/progress-fixtures";
import { ProgressPage } from "./progress-page";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProgressPage for a returning learner", () => {
  it("shows the streak, longest run and four week labels", () => {
    render(<ProgressPage {...returningLearner} />);
    expect(screen.getByText("4-day streak")).toBeTruthy();
    expect(screen.getByText("Longest so far: 9 days")).toBeTruthy();
    const weeks = screen.getByRole("group", { name: "Last four weeks" });
    for (const l of ["7 Sep", "14 Sep", "21 Sep", "This week"]) {
      expect(within(weeks).getByText(l)).toBeTruthy();
    }
  });

  it("has one h1 and h2 section headings", () => {
    render(<ProgressPage {...returningLearner} />);
    // jsdom ignores CSS, so both h1s are in the tree; Tailwind shows one per breakpoint.
    const h1s = screen.getAllByRole("heading", { level: 1, name: "Progress" });
    expect(h1s.map((h) => h.closest("header")?.className.includes("lg:hidden"))).toEqual([
      true,
      false,
    ]);
    expect(screen.getByRole("heading", { level: 2, name: "Needs practice" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Units" })).toBeTruthy();
  });

  it("shows the three stats", () => {
    render(<ProgressPage {...returningLearner} />);
    expect(screen.getByText("86").nextSibling?.textContent).toBe("phrases learned");
    expect(screen.getByText("3").nextSibling?.textContent).toBe("units done");
    expect(screen.getByText("52").nextSibling?.textContent).toBe("minutes this week");
  });

  it("lists three weak skills with meters and the spare-minutes line", () => {
    render(<ProgressPage {...returningLearner} />);
    const meters = screen.getAllByRole("meter");
    expect(meters.map((m) => m.getAttribute("aria-valuenow"))).toEqual(["35", "48", "55"]);
    expect(screen.getByRole("meter", { name: "Hearing õ strength" })).toBeTruthy();
    expect(screen.getByText("Spare minutes in a session go to these.")).toBeTruthy();
  });

  it("lists five units with Done, 60% and a locked hint", () => {
    render(<ProgressPage {...returningLearner} />);
    const list = screen.getByRole("list", { name: "Units" });
    // The open unit's lessons are list items too, one level down.
    const items = within(list)
      .getAllByRole("listitem")
      .filter((li) => li.parentElement === list);
    expect(items).toHaveLength(5);
    expect(screen.getAllByText("Done")).toHaveLength(3);
    expect(screen.getByText("60%")).toBeTruthy();
    expect(screen.getByText("Unit 4, 60% steady")).toBeTruthy();
    expect(screen.getByText("Opens after the unit 4 test")).toBeTruthy();
  });

  it("has back, nav, streak badge, footer links and the credit", () => {
    render(<ProgressPage {...returningLearner} />);
    expect(screen.getByRole("link", { name: "Back" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Progress" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("img", { name: "4-day streak" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report a mistake" })).toBeTruthy();
    for (const n of ["Privacy", "Delete my data"]) {
      expect(screen.getByRole("link", { name: n })).toBeTruthy();
    }
    expect(screen.getByRole("link", { name: CREDIT_TEXT }).getAttribute("href")).toBe(CREDIT_URL);
    expect(screen.getByRole("contentinfo").textContent).toContain(DISCLAIMER);
  });
});

describe("ProgressPage streak panel", () => {
  it("centres the day-one panel and gives its heading the mockup line-height", () => {
    render(<ProgressPage {...dayOne} />);
    const heading = screen.getByText("Your first petal");
    expect(heading.parentElement?.className).toContain("text-center");
    expect(heading.className).toContain("leading-normal");
  });

  it("centres the panel once a streak has started", () => {
    render(<ProgressPage {...returningLearner} />);
    expect(screen.getByText("4-day streak").parentElement?.className).toContain("text-center");
  });
});

describe("ProgressPage after a broken streak", () => {
  it("keeps the record, the weeks and the flower instead of the empty state", () => {
    render(<ProgressPage {...brokenStreak} />);
    expect(screen.getByText("0-day streak")).toBeTruthy();
    expect(screen.getByText("Longest so far: 9 days")).toBeTruthy();
    expect(screen.queryByText("Your first petal")).toBeNull();
    expect(screen.getByRole("group", { name: "Last four weeks" })).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "3 of 7 petals" }).length).toBeGreaterThan(0);
  });

  it("still shows the streak badge on desktop", () => {
    render(<ProgressPage {...brokenStreak} />);
    expect(screen.getByRole("img", { name: "0-day streak" })).toBeTruthy();
  });
});

describe("ProgressPage on day one", () => {
  it("shows the first-petal empty state and no weeks strip", () => {
    render(<ProgressPage {...dayOne} />);
    expect(screen.getByText("Your first petal")).toBeTruthy();
    expect(
      screen.getByText("Practice today and it grows. One petal a day, seven make a flower."),
    ).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Last four weeks" })).toBeNull();
    expect(screen.getByRole("img", { name: "0 of 7 petals" })).toBeTruthy();
  });

  it("has no streak badge", () => {
    render(<ProgressPage {...dayOne} />);
    expect(screen.queryByRole("img", { name: /-day streak/ })).toBeNull();
  });

  it("explains the empty weak spots and drops the spare-minutes line", () => {
    render(<ProgressPage {...dayOne} />);
    expect(screen.getByText(/Your weak spots show up here after a few sessions/)).toBeTruthy();
    expect(screen.queryByText(/Spare minutes/)).toBeNull();
    expect(screen.queryAllByRole("meter")).toHaveLength(0);
  });

  it("marks unit 1 as just started and locks the rest with hints", () => {
    render(<ProgressPage {...dayOne} />);
    expect(screen.getByText("Unit 1, just started")).toBeTruthy();
    expect(screen.getByText("5%")).toBeTruthy();
    expect(screen.getByText("Opens after the unit 1 test")).toBeTruthy();
    expect(screen.getByText("Opens after the unit 2 test")).toBeTruthy();
  });
});

describe("ProgressPage unit list", () => {
  const expanded = (name: RegExp) =>
    screen.getByRole("button", { name }).getAttribute("aria-expanded");

  it("opens the active unit at first and keeps the others closed", () => {
    render(<ProgressPage {...returningLearner} />);
    expect(expanded(/Shopping/)).toBe("true");
    for (const n of [/Meeting people/, /Survival phrases/, /Café and restaurant/, /Prices/]) {
      expect(expanded(n)).toBe("false");
    }
    expect(screen.getByRole("link", { name: "I live, you work: verb endings" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Hello and goodbye" })).toBeNull();
  });

  it("opens only the first active unit when there are more", () => {
    const units = returningLearner.units.map((u) =>
      u.number === 5 ? { ...u, state: "active" as const, steadyPct: 5, petals: 1 } : u,
    );
    render(<ProgressPage {...returningLearner} units={units} />);
    expect(expanded(/Shopping/)).toBe("true");
    expect(expanded(/Prices and paying/)).toBe("false");
  });

  it("links only learned lessons, to their pages", () => {
    render(<ProgressPage {...dayOne} />);
    expect(screen.getByRole("link", { name: "Hello and goodbye" }).getAttribute("href")).toBe(
      "/lesson/u01-1",
    );
    for (const name of ["Please, thank you, sorry", "Sorry, I don't understand"]) {
      const lesson = screen.getByRole("link", { name });
      expect(lesson.getAttribute("aria-disabled")).toBe("true");
      expect(lesson.hasAttribute("href")).toBe(false);
    }
    const hrefs = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "")
      .filter((h) => h.startsWith("/lesson/"));
    expect(hrefs).toEqual(["/lesson/u01-1"]);
  });
});
