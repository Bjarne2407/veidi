import type { ReachUnit } from "../parts/lesson-reach-chart";

export interface ReachDrop {
  unit: number;
  /** Position of the lesson in its unit, from 1. */
  lesson: number;
}

// The largest fall in people from one lesson to the next in content order, as "after" the
// earlier lesson. Only pairs whose later lesson somebody started count, so the fall to lessons
// nobody started is no drop. The first pair wins a tie. Null with fewer than two lessons
// started or when the largest fall is 0 or less.
export function biggestDrop(units: readonly ReachUnit[]): ReachDrop | null {
  const lessons = units.flatMap((u) =>
    u.lessons.map((l, i) => ({ unit: u.unit, lesson: i + 1, users: l.users })),
  );
  if (lessons.filter((l) => l.users > 0).length < 2) return null;
  let best: ReachDrop | null = null;
  let bestFall = 0;
  for (let i = 1; i < lessons.length; i++) {
    const before = lessons[i - 1];
    const after = lessons[i];
    if (before === undefined || after === undefined || after.users === 0) continue;
    const fall = before.users - after.users;
    if (fall > bestFall) {
      bestFall = fall;
      best = { unit: before.unit, lesson: before.lesson };
    }
  }
  return best;
}

export function reachSentence(units: readonly ReachUnit[]): string {
  const drop = biggestDrop(units);
  const base = "People who started each lesson.";
  return drop === null
    ? base
    : `${base} Biggest drop: after unit ${drop.unit}, lesson ${drop.lesson}.`;
}
