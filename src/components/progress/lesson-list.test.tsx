// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LessonList } from "./lesson-list";

const LESSONS = [
  { id: "u01-1", title: "Hello and goodbye", learned: true },
  { id: "u01-2", title: "Please, thank you, sorry", learned: true },
  { id: "u01-3", title: "Sorry, I don't understand", learned: false },
];

describe("LessonList", () => {
  it("links a learned lesson to its page", () => {
    render(<LessonList id="l1" unit={1} lessons={LESSONS} hidden={false} />);
    const link = screen.getByRole("link", { name: "Hello and goodbye" });
    expect(link.getAttribute("href")).toBe("/lesson/u01-1");
    expect(link.hasAttribute("aria-disabled")).toBe(false);
    expect(
      screen.getByRole("link", { name: "Please, thank you, sorry" }).getAttribute("href"),
    ).toBe("/lesson/u01-2");
  });

  it("greys a lesson not learned: a dimmed link with no href and no tab stop", () => {
    render(<LessonList id="l1" unit={1} lessons={LESSONS} hidden={false} />);
    const todo = screen.getByRole("link", { name: "Sorry, I don't understand" });
    expect(todo.getAttribute("aria-disabled")).toBe("true");
    expect(todo.hasAttribute("href")).toBe(false);
    expect(todo.hasAttribute("tabindex")).toBe(false);
    expect(todo.tagName).toBe("SPAN");
    expect(todo.className).toContain("text-ink-3");
  });

  it("marks a learned lesson with a filled check and the others with an empty circle", () => {
    render(<LessonList id="l1" unit={1} lessons={LESSONS} hidden={false} />);
    const done = screen.getByRole("link", { name: "Hello and goodbye" });
    const doneMark = done.firstElementChild;
    expect(doneMark?.className).toContain("bg-brand");
    expect(doneMark?.querySelector("svg")).not.toBeNull();
    const todoMark = screen.getByRole("link", {
      name: "Sorry, I don't understand",
    }).firstElementChild;
    expect(todoMark?.className).toContain("border-2");
    expect(todoMark?.childElementCount).toBe(0);
  });

  it("lists every lesson in order under the given id", () => {
    render(<LessonList id="l1" unit={1} lessons={LESSONS} hidden={false} />);
    const list = screen.getByRole("list");
    expect(list.id).toBe("l1");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(LESSONS.map((l) => l.title));
  });

  it("is out of the accessibility tree when hidden", () => {
    render(<LessonList id="l1" unit={1} lessons={LESSONS} hidden />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
