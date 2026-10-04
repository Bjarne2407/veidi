import { describe, expect, it } from "vitest";

import { testLine, unitFigure, unitSubtitle } from "./progress-copy";
import type { UnitView } from "./progress-types";

type Unit = Omit<UnitView, "lessons">;

const active = (steadyPct: number): Unit => ({
  number: 4,
  name: "Shopping",
  state: "active",
  steadyPct,
});

describe("unitSubtitle", () => {
  it("says just started under 10 percent", () => {
    expect(unitSubtitle(active(5))).toBe("Unit 4, just started");
    expect(unitSubtitle(active(0))).toBe("Unit 4, just started");
  });
  it("gives the steady percentage from 10 up", () => {
    expect(unitSubtitle(active(10))).toBe("Unit 4, 10% steady");
    expect(unitSubtitle(active(60))).toBe("Unit 4, 60% steady");
  });
  it("names only the unit when done", () => {
    expect(unitSubtitle({ number: 1, name: "Meeting people", state: "done" })).toBe("Unit 1");
  });
  it("says a passed unit is passed, whatever its state", () => {
    expect(unitSubtitle({ number: 2, name: "x", state: "done", passed: true })).toBe(
      "Unit 2, passed",
    );
    expect(
      unitSubtitle({ number: 2, name: "x", state: "active", steadyPct: 5, passed: true }),
    ).toBe("Unit 2, passed");
  });
  it("shows the unlock hint when locked", () => {
    const u: Unit = { number: 5, name: "x", state: "locked", unlockHint: "Opens after unit 4" };
    expect(unitSubtitle(u)).toBe("Opens after unit 4");
  });
});

describe("rounding and gaps", () => {
  it("rounds a fractional percentage in both lines", () => {
    expect(unitSubtitle(active(60.333))).toBe("Unit 4, 60% steady");
    expect(unitFigure(active(60.333))).toBe("60%");
  });
  it("names only the unit for a locked unit without a hint", () => {
    expect(unitSubtitle({ number: 6, name: "x", state: "locked" })).toBe("Unit 6");
  });
  it("treats an active unit without a percentage as just started at 0%", () => {
    const u: Unit = { number: 2, name: "x", state: "active" };
    expect(unitSubtitle(u)).toBe("Unit 2, just started");
    expect(unitFigure(u)).toBe("0%");
  });
});

describe("unitFigure", () => {
  it("is Done, a percentage, or empty", () => {
    expect(unitFigure({ number: 1, name: "x", state: "done" })).toBe("Done");
    expect(unitFigure(active(60))).toBe("60%");
    expect(unitFigure({ number: 5, name: "x", state: "locked" })).toBe("");
  });
});

describe("testLine", () => {
  it("says what passes while the test is offered", () => {
    expect(testLine({ state: "offered" })).toBe("To pass: 16 of 20");
  });
  it("says again tomorrow after a failed try today", () => {
    expect(testLine({ state: "tomorrow" })).toBe("Again tomorrow");
  });
  it("gives the passing score, with halves for a typo", () => {
    expect(testLine({ state: "passed", score: 18 })).toBe("Passed, 18 of 20");
    expect(testLine({ state: "passed", score: 17.5 })).toBe("Passed, 17.5 of 20");
  });
  it("says only Passed when the score is not known", () => {
    expect(testLine({ state: "passed" })).toBe("Passed");
  });
});
