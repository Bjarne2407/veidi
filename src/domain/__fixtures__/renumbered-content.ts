// Plan 48: PLANNER_CONTENT with its units renumbered. In units 1 to 3 the
// first lesson of a day skips the unit gate and the load check, so tests of
// those checks use LATE_CONTENT, the same content as units 4 and 5.
import type { Content } from "@/contracts/content";
import { PLANNER_CONTENT } from "@/domain/__fixtures__/planner-content";

// Unit 1 becomes 1 + shift, unit 2 becomes 2 + shift; lessons and items stay.
export const renumbered = (shift: number): Content => ({
  ...PLANNER_CONTENT,
  units: PLANNER_CONTENT.units.map((u) => ({ ...u, unit: u.unit + shift })),
});

export const LATE_CONTENT = renumbered(3);
