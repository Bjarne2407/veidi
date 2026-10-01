import { describe, expect, it } from "vitest";

import { lessonRows, percent, phraseRows } from "./shape";

const list = {
  units: [
    {
      lessons: [
        { id: "u01-1", title: "One" },
        { id: "u01-2", title: "Two" },
      ],
    },
    {
      lessons: [
        { id: "u02-1", title: "Three" },
        { id: "u02-2", title: "Four" },
      ],
    },
  ],
};

describe("lessonRows", () => {
  it("stops at the furthest started lesson and shows gaps as 0", () => {
    const rows = lessonRows(list, [
      { lessonId: "u02-1", users: 1 },
      { lessonId: "u01-1", users: 4 },
    ]);
    expect(rows.map((r) => [r.lessonId, r.users, r.pct])).toEqual([
      ["u01-1", 4, 100],
      ["u01-2", 0, 0],
      ["u02-1", 1, 25],
    ]);
  });

  it("ignores lesson ids that are not in the content", () => {
    expect(lessonRows(list, [{ lessonId: "zz-9", users: 3 }])).toEqual([]);
  });

  it("gives 0 percent without dividing by zero when nobody started lesson 1", () => {
    const rows = lessonRows(list, [{ lessonId: "u01-2", users: 2 }]);
    expect(rows.map((r) => r.pct)).toEqual([0, 0]);
  });
});

describe("phraseRows", () => {
  it("rounds the rate and falls back to the raw id", () => {
    const rows = phraseRows(
      [
        { itemId: "a", attempts: 3 * 3, wrong: 2 },
        { itemId: "gone", attempts: 5, wrong: 5 },
      ],
      new Map([["a", "Tere"]]),
    );
    expect(rows.map((r) => [r.phrase, r.rate])).toEqual([
      ["Tere", 22],
      ["gone", 100],
    ]);
  });

  it("returns 0 for a zero whole", () => {
    expect(percent(0, 0)).toBe(0);
  });
});
