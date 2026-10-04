import { describe, expect, it } from "vitest";

import type { ReachUnit } from "../parts/lesson-reach-chart";
import { biggestDrop, reachSentence } from "./reach-drop";

// People per lesson, split into units of the given sizes.
function units(people: number[], sizes: number[] = [people.length]): ReachUnit[] {
  let at = 0;
  return sizes.map((size, i) => ({
    unit: i + 1,
    lessons: people.slice(at, (at += size)).map((users, j) => ({
      lessonId: `u${i + 1}-${j + 1}`,
      title: null,
      users,
    })),
  }));
}

describe("biggestDrop", () => {
  it("finds the clear largest fall, across a unit border too", () => {
    expect(biggestDrop(units([10, 9, 4, 3], [2, 2]))).toEqual({ unit: 1, lesson: 2 });
    expect(biggestDrop(units([10, 9, 8, 2], [2, 2]))).toEqual({ unit: 2, lesson: 1 });
  });

  it("takes the first pair on a tie", () => {
    expect(biggestDrop(units([10, 7, 7, 4]))).toEqual({ unit: 1, lesson: 1 });
  });

  it("has no drop with fewer than two lessons started", () => {
    expect(biggestDrop(units([]))).toBeNull();
    expect(biggestDrop(units([5, 0, 0]))).toBeNull();
    expect(biggestDrop(units([0, 0, 3]))).toBeNull();
  });

  it("has no drop when two lessons have the same number of people", () => {
    expect(biggestDrop(units([6, 6]))).toBeNull();
  });

  it("ignores the fall to lessons nobody started", () => {
    expect(biggestDrop(units([10, 9, 9, 0, 0]))).toEqual({ unit: 1, lesson: 1 });
  });

  it("has no drop when every later lesson has more people than the one before", () => {
    expect(biggestDrop(units([2, 3, 5]))).toBeNull();
  });

  it("counts a fall after a rise", () => {
    expect(biggestDrop(units([2, 8, 3]))).toEqual({ unit: 1, lesson: 2 });
  });
});

describe("reachSentence", () => {
  it("adds the second sentence only with a drop", () => {
    expect(reachSentence(units([10, 9, 9, 0, 0]))).toBe(
      "People who started each lesson. Biggest drop: after unit 1, lesson 1.",
    );
    expect(reachSentence(units([4]))).toBe("People who started each lesson.");
  });
});
