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
    const items = within(screen.getByRole("list", { name: "Units" })).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(screen.getAllByText("Done")).toHaveLength(3);
    expect(screen.getByText("60%")).toBeTruthy();
    expect(screen.getByText("Unit 4, 60% steady")).toBeTruthy();
    expect(screen.getByText("Opens when unit 4 is 70% steady")).toBeTruthy();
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
    expect(screen.getByText("Opens when unit 1 is 70% steady")).toBeTruthy();
    expect(screen.getByText("Opens after unit 2")).toBeTruthy();
  });
});
