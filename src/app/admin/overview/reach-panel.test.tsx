// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReachPanel } from "./reach-panel";

vi.mock("./lesson-reach-browser", () => ({
  LessonReachBrowser: ({ units }: { units: unknown[] }) => (
    <div data-testid="bars">{units.length}</div>
  ),
}));

afterEach(cleanup);

const UNITS = [
  { unit: 1, lessons: [{ lessonId: "a", title: "A", users: 2 }] },
  { unit: 2, lessons: [{ lessonId: "b", title: "B", users: 0 }] },
  { unit: 3, lessons: [{ lessonId: "c", title: "C", users: 0 }] },
];

describe("ReachPanel", () => {
  it("names the last unit's number when the numbers have a gap", () => {
    render(<ReachPanel units={[UNITS[0]!, { ...UNITS[2]!, unit: 5 }]} />);
    expect(screen.getByText("People who started each lesson, units 1 to 5.")).toBeTruthy();
  });

  it("names the number of units drawn and links to the content page", () => {
    render(<ReachPanel units={UNITS} />);
    expect(screen.getByRole("heading", { name: "How far people got" })).toBeTruthy();
    expect(screen.getByText("People who started each lesson, units 1 to 3.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Content" }).getAttribute("href")).toBe(
      "/admin/content",
    );
    expect(screen.getByTestId("bars").textContent).toBe("3");
  });
});
