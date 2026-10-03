import type { UnitView } from "./progress-types";

/** What the copy reads of a unit: everything but its lessons. */
type UnitLine = Omit<UnitView, "lessons">;

/** Under this many percent steady an active unit is "just started". */
const JUST_STARTED_BELOW = 10;

/** The small line under a unit name. */
export function unitSubtitle(unit: UnitLine): string {
  const label = `Unit ${String(unit.number)}`;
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
