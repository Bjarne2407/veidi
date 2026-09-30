import { describe, expect, it } from "vitest";

import { unitFigure, unitSubtitle } from "./progress-copy";
import type { UnitView } from "./progress-types";

const active = (steadyPct: number): UnitView => ({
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
  it("shows the unlock hint when locked", () => {
    const u: UnitView = { number: 5, name: "x", state: "locked", unlockHint: "Opens after unit 4" };
    expect(unitSubtitle(u)).toBe("Opens after unit 4");
  });
});

describe("unitFigure", () => {
  it("is Done, a percentage, or empty", () => {
    expect(unitFigure({ number: 1, name: "x", state: "done" })).toBe("Done");
    expect(unitFigure(active(60))).toBe("60%");
    expect(unitFigure({ number: 5, name: "x", state: "locked" })).toBe("");
  });
});
