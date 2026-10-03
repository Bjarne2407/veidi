// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUDIO_FIXTURE, CARDS_LESSON_FIXTURE, lessonWithItems } from "./__fixtures__/lesson";
import { LessonIntro } from "./lesson-intro";

afterEach(cleanup);

function setup() {
  const lesson = lessonWithItems(11);
  const onPractise = vi.fn();
  render(
    <LessonIntro
      lesson={lesson}
      audio={AUDIO_FIXTURE}
      onPractise={onPractise}
      group={{ items: lesson.items.slice(4, 8), index: 1, count: 3 }}
    />,
  );
  return { onPractise };
}

const region = () => screen.getByRole("region", { name: "New lesson" });

describe("lesson intro in group mode", () => {
  it("shows the group's rows only, under the title as h1", () => {
    setup();
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(screen.getByText("Fraas 5")).toBeTruthy();
    expect(screen.queryByText("Fraas 4")).toBeNull();
    expect(screen.queryByText("Fraas 9")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(CARDS_LESSON_FIXTURE.title);
  });

  it("shows the New lesson kicker, the group's number and one segment per group", () => {
    setup();
    const segments = [...region().querySelectorAll("[aria-hidden='true'] > i")];
    expect(within(region()).getByText("New lesson")).toBeTruthy();
    expect(within(region()).getByText("2 of 3")).toBeTruthy();
    expect(segments.map((s) => s.className.includes("bg-ink"))).toEqual([true, true, false]);
  });

  it("has only Practice these, which practises", () => {
    const { onPractise } = setup();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(onPractise).toHaveBeenCalledOnce();
  });
});
