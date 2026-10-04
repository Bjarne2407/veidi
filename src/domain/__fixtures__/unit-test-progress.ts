// Plan 57: a learner who finished some units of TEST_CONTENT, for the test
// session's planner and controller tests. Their lessons were introduced ten
// days before NOW and every live item is a settled review card due in 8 days.
import type { ProgressState } from "@/contracts/progress";
import { card, progress } from "@/domain/__fixtures__/planner-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";

const INTRODUCED = "2026-09-20";

export function unitsDone(units: readonly number[], fields: Partial<ProgressState> = {}) {
  const done = TEST_CONTENT.units.filter((u) => units.includes(u.unit));
  const lessons = done.flatMap((u) => u.lessons).map((l) => [l.id, INTRODUCED] as const);
  const live = units.flatMap(itemsOf).filter((item) => !item.removed);
  return progress({
    lessons: Object.fromEntries(lessons),
    cards: Object.fromEntries(live.map((item) => [item.id, card()])),
    ...fields,
  });
}
