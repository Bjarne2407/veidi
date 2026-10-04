import { describe, expect, it } from "vitest";

import { contentSchema } from "@/contracts/content";
import { emptyState } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

import {
  type Attempt,
  firstPasses,
  type GapDay,
  isStarved,
  longestFailRun,
  longestLessonGap,
  longestTestWait,
} from "./simulate-learner-report";

// A day with a new lesson, and n days without one, each with `left` lessons not started yet.
const lessonDay = (left = 5): GapDay => ({ lessonsStarted: 1, lessonsRemaining: left });
const quietDays = (n: number, left = 5): GapDay[] =>
  Array.from({ length: n }, () => ({ lessonsStarted: 0, lessonsRemaining: left }));

describe("longestLessonGap and isStarved", () => {
  it("does not call seven days in a row without a new lesson starved", () => {
    const days = [lessonDay(), ...quietDays(7), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(7);
    expect(isStarved(days)).toBe(false);
  });

  it("calls eight days in a row without a new lesson starved", () => {
    const days = [lessonDay(), ...quietDays(8), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("counts a day with no due cards and a day off like any other day", () => {
    const nothingDue = { due: 0, practised: true, lessonsStarted: 0, lessonsRemaining: 5 };
    const dayOff = { due: 12, practised: false, lessonsStarted: 0, lessonsRemaining: 5 };
    const days = [lessonDay(), ...quietDays(3), nothingDue, dayOff, ...quietDays(3), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("does not count the days after the course's final lesson was started", () => {
    const days = [lessonDay(1), ...quietDays(2, 1), lessonDay(0), ...quietDays(20, 0)];
    expect(longestLessonGap(days)).toBe(2);
    expect(isStarved(days)).toBe(false);
  });

  it("counts a run that reaches the last simulated day while lessons remain", () => {
    const days = [lessonDay(), ...quietDays(2), lessonDay(4), ...quietDays(8, 4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("takes the longest of several runs", () => {
    const days = [...quietDays(3), lessonDay(), ...quietDays(5), lessonDay(4), ...quietDays(1, 4)];
    expect(longestLessonGap(days)).toBe(5);
  });
});

const attempt = (unit: number, passed: boolean): Attempt => ({ unit, day: 1, passed });

describe("unit test attempts", () => {
  it("counts the most failed attempts in a row at one unit, not across units", () => {
    const attempts = [
      attempt(1, false),
      attempt(2, false),
      attempt(1, false),
      attempt(1, true),
      attempt(2, true),
    ];
    expect(longestFailRun(attempts)).toBe(2);
    expect(longestFailRun([])).toBe(0);
  });

  it("counts a unit as passed the first time only when its first attempt passed", () => {
    const attempts = [attempt(1, true), attempt(2, false), attempt(2, true), attempt(3, true)];
    expect(firstPasses(attempts)).toBe("2/3");
  });
});

const content = contentSchema.parse(generated);

describe("longestTestWait", () => {
  const unit1 = content.units[0]!;
  const lessons = (day: string) => Object.fromEntries(unit1.lessons.map((l) => [l.id, day]));

  it("counts the days from a unit's last lesson to its passed test", () => {
    const state = {
      ...emptyState(),
      lessons: { ...lessons("2026-06-01"), [unit1.lessons[0]!.id]: "2026-05-30" },
      tests: { "1": { lastDay: "2026-06-04", passed: true } },
    };
    expect(longestTestWait(content, state, "2026-08-23")).toBe(3);
  });

  it("counts to the last day while the test is not passed, and skips units not finished", () => {
    const state = {
      ...emptyState(),
      lessons: { ...lessons("2026-06-01"), [content.units[1]!.lessons[0]!.id]: "2026-06-02" },
      tests: { "1": { lastDay: "2026-06-05", passed: false } },
    };
    expect(longestTestWait(content, state, "2026-06-11")).toBe(10);
  });
});
