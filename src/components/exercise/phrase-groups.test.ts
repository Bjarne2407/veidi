import { describe, expect, it } from "vitest";

import { CARDS_LESSON_FIXTURE, lessonWithItems } from "./__fixtures__/lesson";
import { phraseGroups } from "./phrase-groups";

const sizes = (n: number) => phraseGroups(lessonWithItems(n)).map((g) => g.length);

describe("phraseGroups", () => {
  it.each([
    [1, [1]],
    [4, [4]],
    [5, [3, 2]],
    [8, [4, 4]],
    [9, [3, 3, 3]],
    [11, [4, 4, 3]],
    [13, [4, 3, 3, 3]],
    [16, [4, 4, 4, 4]],
  ])("splits %i items into %j", (n, expected) => {
    expect(sizes(n)).toEqual(expected);
  });

  it("gives a lesson with no live items no groups", () => {
    expect(phraseGroups(lessonWithItems(0))).toEqual([]);
    const [only] = lessonWithItems(1).items;
    expect(phraseGroups({ ...CARDS_LESSON_FIXTURE, items: [{ ...only!, removed: true }] })).toEqual(
      [],
    );
  });

  it("leaves a removed item out before grouping", () => {
    const items = lessonWithItems(5).items.map((item, n) =>
      n === 0 ? { ...item, removed: true as const } : item,
    );
    const groups = phraseGroups({ ...CARDS_LESSON_FIXTURE, items });
    expect(groups.map((g) => g.length)).toEqual([4]);
    expect(groups.flat().some((item) => item.removed)).toBe(false);
  });

  it("joins back to the live items in lesson order", () => {
    for (const n of [1, 5, 11, 13, 16]) {
      const lesson = lessonWithItems(n);
      expect(phraseGroups(lesson).flat()).toEqual(lesson.items);
    }
  });
});
