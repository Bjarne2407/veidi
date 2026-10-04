import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey, dayNumber } from "@/domain/days";
import { newSession, planNext } from "@/domain/planner";
import { hasPetal, lessonStatus, testStatus } from "@/domain/stats";

const DAYS_A_WEEK = 7;
// 1970-01-01 was a Thursday: (day number + 3) % 7 counts from Monday = 0.
const EPOCH_WEEKDAY_SHIFT = 3;

/** What home offers: the next lesson, the review, and whether "Practice anyway" has anything. */
export interface HomeStarts {
  /** The next lesson's title when one may start now, else null. */
  lessonTitle: string | null;
  /**
   * What "Review {n} phrases" counts: the cards a fresh review counts as due at its start, so
   * home never offers a review that would show nothing.
   */
  dueCount: number;
  /** A fresh review has an activity: with nothing due, that is a waiting dialogue or a weak spot. */
  hasLeftovers: boolean;
  /** The gate unit's test (P19): offered when not tried today, `tried` once it was; null for none. */
  test: { unit: number; tried: boolean; hasNext: boolean } | null;
}

/** Works the starts out with `lessonStatus` and the first plan of a fresh review. */
export function homeStarts(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): HomeStarts {
  const status = lessonStatus(content, progress, nowMs, offsetMin);
  const review = newSession(nowMs, { kind: "review" });
  const first = planNext(content, progress, review, nowMs, offsetMin);
  const { gate } = testStatus(content, progress, nowMs, offsetMin);
  return {
    test: gate
      ? {
          unit: gate.unit,
          tried: gate.today,
          hasNext: content.units.some((u) => u.unit === gate.unit + 1),
        }
      : null,
    lessonTitle: status.ok ? status.lesson.title : null,
    dueCount: first.session.dueAtStart ?? 0,
    hasLeftovers: first.activity !== null,
  };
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
