// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LessonDropOff } from "./lesson-drop-off";
import { lessonRows } from "./shape";

afterEach(cleanup);

const list = {
  units: [{ lessons: [{ id: "l1", title: "Hello" }, { id: "l2", title: "Gap" }, { id: "l3" }] }],
};

describe("LessonDropOff", () => {
  it("shows a gap lesson with 0 and ignores an unknown lesson id", () => {
    const rows = lessonRows(list, [
      { lessonId: "l1", users: 4 },
      { lessonId: "l3", users: 1 },
      { lessonId: "nope", users: 9 },
    ]);
    render(<LessonDropOff rows={rows} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toContain("l1 Hello");
    expect(items[0]?.textContent).toContain("Started 4");
    expect(items[1]?.textContent).toContain("Started 0");
    expect(items[2]?.textContent).toContain("Started 1");
    expect(screen.queryByText(/nope/)).toBeNull();
  });

  it("says so when no lesson was started", () => {
    render(<LessonDropOff rows={[]} />);
    expect(screen.getByText("No lessons started yet.")).toBeTruthy();
  });
});
