// The unit test's sample (decision P19, plan 57): UNIT_TEST_SIZE live phrases
// of one unit, spread evenly over its lessons, earlier lessons first, each
// typed in one of P15's review modes, never tiles. The sample is fixed for a
// unit and a day (4 am rollover), so a retake the next day asks a fresh one.
import type { CardActivity } from "@/contracts/activity";
import type { Content, Item } from "@/contracts/content";
import { type ProgressState, UNIT_TEST_SIZE } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { CLOZE_SHARE, DICTATE_SHARE, hashish } from "@/domain/planner";

export type TestQuestion = Pick<CardActivity, "id" | "mode">;

// How many questions each lesson gets: one per lesson in turn, from the first,
// skipping a lesson once all its live items are taken. A 4-lesson unit gets
// 5 each, a 3-lesson unit 7, 7 and 6; a short lesson's shortfall goes to the
// others, and a unit with fewer live items than the test asks all of them.
function shares(sizes: readonly number[]): number[] {
  const taken = sizes.map(() => 0);
  let left = Math.min(
    UNIT_TEST_SIZE,
    sizes.reduce((sum, n) => sum + n, 0),
  );
  for (let round = 0; left > 0; round++) {
    for (const [i, size] of sizes.entries()) {
      if (left > 0 && round < size) {
        taken[i] = round + 1;
        left -= 1;
      }
    }
  }
  return taken;
}

// Progress is not read yet: every live phrase of the unit can be asked, known
// or not. A unit that doesn't exist has no test.
export function unitTest(
  content: Content,
  _progress: ProgressState,
  unit: number,
  nowMs: number,
  offsetMin: number,
): TestQuestion[] {
  const lessons = content.units.find((u) => u.unit === unit)?.lessons ?? [];
  const day = dayKey(nowMs, offsetMin);
  const ranked = lessons.map((lesson) =>
    lesson.items
      .filter((item) => !item.removed)
      .map((item) => ({ item, key: `test:${unit}:${day}:${item.id}` }))
      .map((q) => ({ ...q, rank: hashish(q.key) }))
      .sort((a, b) => a.rank - b.rank),
  );
  const counts = shares(ranked.map((items) => items.length));
  return ranked.flatMap((items, i) => items.slice(0, counts[i]).map(question));
}

// P15's typed shares, as modeFor gives a review card: dictation, the gap when
// the item has one, else the whole phrase. The mode comes from the same key,
// hashed again: the order took the lowest ranks, so reading the mode off the
// rank itself would skew the sample to dictation.
function question({ item, key }: { item: Item; key: string }): TestQuestion {
  const u = hashish(`mode:${key}`);
  if (u < DICTATE_SHARE) return { id: item.id, mode: "dictate" };
  if (u < DICTATE_SHARE + CLOZE_SHARE && item.cloze) return { id: item.id, mode: "cloze" };
  return { id: item.id, mode: "produce" };
}
