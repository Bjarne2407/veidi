// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LessonReachChart } from "./lesson-reach-chart";

afterEach(cleanup);

const units = [
  {
    unit: 1,
    lessons: [
      { lessonId: "u01-1", title: "One", users: 8 },
      { lessonId: "u01-2", title: "Two", users: 4 },
    ],
  },
  { unit: 2, lessons: [{ lessonId: "u02-1", title: null, users: 0 }] },
];

describe("LessonReachChart", () => {
  it("draws every lesson in order, including one nobody started", () => {
    const { container } = render(<LessonReachChart units={units} />);
    const slots = [...container.querySelectorAll("[data-lesson]")];
    expect(slots.map((s) => s.getAttribute("data-lesson"))).toEqual(["u01-1", "u01-2", "u02-1"]);
    expect(slots[2]!.children).toHaveLength(0);
  });

  it("sizes bars as a share of the biggest and numbers the units", () => {
    const { container } = render(<LessonReachChart units={units} />);
    const heights = [...container.querySelectorAll<HTMLElement>("[data-lesson] > div")].map(
      (b) => b.style.height,
    );
    expect(heights).toEqual(["max(2px, 100%)", "max(2px, 50%)"]);
    expect(container.textContent).toContain("1");
    expect(container.textContent).toContain("2");
  });

  it("titles a bar with its unit, lesson and count", () => {
    const { container } = render(<LessonReachChart units={units} />);
    expect(container.querySelector("[data-lesson='u01-2']")?.getAttribute("title")).toBe(
      "Unit 1, lesson 2\n4 people started",
    );
  });

  it("gives the numbers as a table with one row per lesson", () => {
    render(<LessonReachChart units={units} />);
    const table = screen.getByRole("table", { name: "People who started each lesson" });
    const rows = within(table).getAllByRole("row");
    expect(rows.map((r) => r.textContent)).toEqual(["UnitLessonPeople", "118", "124", "210"]);
  });
});

describe("LessonReachChart unitWord", () => {
  it("writes Unit before each number only when asked", () => {
    const plain = render(<LessonReachChart units={units} />);
    expect(plain.container.textContent).not.toContain("Unit 1Unit");
    expect(plain.container.querySelector("[aria-hidden] span.text-center")?.textContent).toBe("1");
    cleanup();
    const worded = render(<LessonReachChart units={units} unitWord />);
    expect(worded.container.querySelector("[aria-hidden] span.text-center")?.textContent).toBe(
      "Unit 1",
    );
  });
});

describe("LessonReachChart spaced", () => {
  it("thins the bars and widens the unit gaps only when asked", () => {
    const plain = render(<LessonReachChart units={units} />);
    const row = (c: HTMLElement) => c.querySelector("[aria-hidden]")!;
    const slot = (c: HTMLElement) => c.querySelector("[data-lesson]")!;
    expect(row(plain.container).className).not.toContain("lg:gap-4");
    expect(slot(plain.container).className).not.toContain("lg:px-[3px]");
    cleanup();
    const spaced = render(<LessonReachChart units={units} spaced />);
    expect(row(spaced.container).className).toContain("lg:gap-4");
    expect(slot(spaced.container).className).toContain("lg:px-[3px]");
  });
});
