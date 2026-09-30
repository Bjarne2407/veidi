import type { ProgressEvent } from "@/contracts/events";
import type { Session } from "@/domain/planner";

/**
 * How many answered cards fill the meter of an open session, which has no time to measure.
 * A stand-in until the product picks a number (see the plan 14 report).
 */
export const OPEN_SESSION_CARDS = 20;

/** The flower meter's value, 0 to 1: time spent over the budget, or answers over a fixed count when open. */
export function sessionProgress(
  session: Session,
  events: readonly ProgressEvent[],
  nowMs: number,
): number {
  const raw =
    session.budgetMs === Infinity
      ? events.filter((e) => e.kind === "answer").length / OPEN_SESSION_CARDS
      : (nowMs - session.startMs) / session.budgetMs;
  return Math.min(1, Math.max(0, raw));
}
