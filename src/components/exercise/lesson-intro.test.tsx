// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUDIO_FIXTURE, LESSON_FIXTURE } from "./__fixtures__/lesson";
import { LessonIntro } from "./lesson-intro";

afterEach(cleanup);

function setup(lesson = LESSON_FIXTURE, audio = AUDIO_FIXTURE) {
  const onPractise = vi.fn();
  render(<LessonIntro lesson={lesson} audio={audio} onPractise={onPractise} />);
  return { onPractise };
}

describe("lesson intro", () => {
  it("gives every phrase a normal and a slow audio button with an accessible name", () => {
    setup();
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    expect(rows).toHaveLength(LESSON_FIXTURE.items.length);
    for (const row of rows) {
      expect(within(row).getByRole("button", { name: "Play" })).toBeTruthy();
      expect(within(row).getByRole("button", { name: "Play slowly" })).toBeTruthy();
    }
  });

  it("shows each phrase in Estonian with its English", () => {
    setup();
    for (const item of LESSON_FIXTURE.items) {
      expect(screen.getByText(item.et)).toBeTruthy();
      expect(screen.getByText(item.en)).toBeTruthy();
    }
  });

  it("sets the title at line-height 1.1 as in the mockup", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("leading-[1.1]");
  });

  it("renders the title, grammar note and sound note", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(LESSON_FIXTURE.title);
    expect(within(screen.getByLabelText("Grammar")).getByText("kas")).toBeTruthy();
    expect(within(screen.getByLabelText("Sound")).getByText("õ")).toBeTruthy();
  });

  it("leaves out the sound note when the lesson has none", () => {
    setup({ ...LESSON_FIXTURE, sound: undefined });
    expect(screen.queryByLabelText("Sound")).toBeNull();
  });

  it("lays out grammar-note tables left-aligned with a fixed first column and a row gap", () => {
    const grammar =
      "<p>Vowels</p><table><tr><td><b>ä</b></td><td>like the <i>a</i> in <i>cat</i></td>" +
      "<td><i>päev</i>, <i>aitäh</i></td></tr><tr><td><b>õ</b></td><td>no English match</td>" +
      "<td><i>õde</i></td></tr></table>";
    setup({ ...LESSON_FIXTURE, grammar });
    const note = screen.getByLabelText("Grammar");
    expect(within(note).getByRole("table")).toBeTruthy();
    for (const rule of [
      "[&_table]:w-full",
      "[&_td]:text-left",
      "[&_td]:align-top",
      "[&_td]:py-1",
      "[&_td:not(:last-child)]:pr-3",
      "[&_td:first-child]:min-w-8",
    ]) {
      expect(note.className).toContain(rule);
    }
    expect(screen.getByLabelText("Sound").innerHTML).not.toContain("[&_td]:text-left");
    expect(note.className).not.toContain("whitespace-nowrap");
  });

  it("starts the recall exercises from Practice these", () => {
    const { onPractise } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(onPractise).toHaveBeenCalledOnce();
  });
});
