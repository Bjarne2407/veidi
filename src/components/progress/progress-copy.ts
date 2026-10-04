import type { UnitTestView, UnitView } from "./progress-types";

/** What the copy reads of a unit: everything but its lessons. */
type UnitLine = Omit<UnitView, "lessons">;

/** Under this many percent steady an active unit is "just started". */
const JUST_STARTED_BELOW = 10;

/** The small line under a unit name. */
export function unitSubtitle(unit: UnitLine): string {
  const label = `Unit ${String(unit.number)}`;
  if (unit.passed) return `${label}, passed`;
  if (unit.state === "done") return label;
  if (unit.state === "locked") return unit.unlockHint ?? label;
  const pct = Math.round(unit.steadyPct ?? 0);
  return pct < JUST_STARTED_BELOW ? `${label}, just started` : `${label}, ${String(pct)}% steady`;
}

/** The figure on the right of a unit row. Empty for locked units. */
export function unitFigure(unit: UnitLine): string {
  if (unit.state === "done") return "Done";
  if (unit.state === "locked") return "";
  return `${String(Math.round(unit.steadyPct ?? 0))}%`;
}

/** "17.5" for a typo's half point, "18" otherwise. */
const scoreText = (score: number): string =>
  Number.isInteger(score) ? String(score) : score.toFixed(1);

/** The small line of the "Unit test" row. */
export function testLine(test: UnitTestView): string {
  if (test.state === "tomorrow") return "Again tomorrow";
  if (test.state === "passed")
    return test.score === undefined ? "Passed" : `Passed, ${scoreText(test.score)} of 20`;
  return "To pass: 16 of 20";
}
