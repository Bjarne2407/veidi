// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Lesson } from "@/contracts/content";

import { AUDIO_FIXTURE, CARDS_LESSON_FIXTURE, lessonWithItems } from "./__fixtures__/lesson";
import { LessonIntro } from "./lesson-intro";

beforeEach(() => {
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Eleven phrases, the tenth removed from content. */
function elevenWithOneRemoved(): Lesson {
  const lesson = lessonWithItems(11);
  return {
    ...lesson,
    items: lesson.items.map((item, n) => (n === 9 ? { ...item, removed: true } : item)),
  };
}

function setup(lesson: Lesson = elevenWithOneRemoved()) {
  const onPractise = vi.fn();
  render(<LessonIntro lesson={lesson} audio={AUDIO_FIXTURE} onPractise={onPractise} revise />);
  return { onPractise };
}

const region = () => screen.getByRole("region", { name: "Lesson" });
const toLast = () => {
  // The cards fixture has five note cards before the phrases.
  for (let i = 0; i < 5; i += 1) fireEvent.click(screen.getByRole("button", { name: "Continue" }));
};

describe("lesson intro read again", () => {
  it("names the screen Lesson and has no New lesson region", () => {
    setup();
    expect(region()).toBeTruthy();
    expect(screen.queryByRole("region", { name: "New lesson" })).toBeNull();
  });

  it("says Lesson as the first screen's kicker, never New lesson", () => {
    setup();
    expect(within(region()).getByText("Lesson")).toBeTruthy();
    expect(screen.queryByText("New lesson")).toBeNull();
    expect(within(region()).getByText("1 of 6")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(CARDS_LESSON_FIXTURE.title);
  });

  it("lists every live phrase in one list on the last screen, with no groups", () => {
    setup();
    toLast();
    expect(within(region()).getByText("6 of 6")).toBeTruthy();
    expect(screen.getAllByRole("list", { name: "Phrases" })).toHaveLength(1);
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByText(/^Fraas/).textContent)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((n) => `Fraas ${String(n)}`),
    );
    expect(screen.queryByText("Fraas 10")).toBeNull();
  });

  it("practises once on Practice these", () => {
    const { onPractise } = setup();
    toLast();
    expect(onPractise).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(onPractise).toHaveBeenCalledOnce();
  });
});
