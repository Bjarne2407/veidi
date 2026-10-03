import { describe, expect, it } from "vitest";

import { reachUnits } from "./reach-units";

const UNITS = [
  { unit: 1, lessons: [{ id: "u1l1", title: "Hello" }, { id: "u1l2" }] },
  { unit: 2, lessons: [{ id: "u2l1", title: "Food" }] },
];

describe("reachUnits", () => {
  it("draws every lesson in content order with 0 where nobody started", () => {
    const out = reachUnits(UNITS, [
      { lessonId: "u2l1", users: 3 },
      { lessonId: "u1l1", users: 5 },
    ]);
    expect(out).toEqual([
      {
        unit: 1,
        lessons: [
          { lessonId: "u1l1", title: "Hello", users: 5 },
          { lessonId: "u1l2", title: null, users: 0 },
        ],
      },
      { unit: 2, lessons: [{ lessonId: "u2l1", title: "Food", users: 3 }] },
    ]);
  });

  it("ignores starts for lessons that are not in the content", () => {
    const out = reachUnits(UNITS, [{ lessonId: "gone", users: 9 }]);
    expect(out.flatMap((u) => u.lessons.map((l) => l.users))).toEqual([0, 0, 0]);
  });
});
