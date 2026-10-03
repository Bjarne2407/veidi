import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey, dayNumber } from "@/domain/days";
import { hasPetal } from "@/domain/stats";

const DAYS_A_WEEK = 7;
// 1970-01-01 was a Thursday: (day number + 3) % 7 counts from Monday = 0.
const EPOCH_WEEKDAY_SHIFT = 3;

/** Cards to review now: reviews due today or earlier, learning cards due by now. Removed items don't count. */
export function dueCount(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): number {
  const live = new Set(
    content.units.flatMap((u) =>
      u.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id)),
    ),
  );
  const today = dayKey(nowMs, offsetMin);
  return Object.entries(progress.cards).filter(([id, card]) => {
    if (!live.has(id) || card.dueAtMs === null) return false;
    return card.state === "review"
      ? dayKey(card.dueAtMs, offsetMin) <= today
      : card.dueAtMs <= nowMs;
  }).length;
}

/** Days with a petal (3 minutes of practice) so far this calendar week (Monday first, 4 am rollover), 0 to 7. */
export function petalsThisWeek(progress: ProgressState, nowMs: number, offsetMin: number): number {
  const today = dayKey(nowMs, offsetMin);
  const sinceMonday = (dayNumber(today) + EPOCH_WEEKDAY_SHIFT) % DAYS_A_WEEK;
  let petals = 0;
  for (let i = 0; i <= sinceMonday; i++) {
    if (hasPetal(progress.days[addDaysKey(today, -i)])) petals++;
  }
  return petals;
}
