import type { ProgressEvent } from "@/contracts/events";
import type { Session } from "@/domain/planner";

/**
 * How many answered cards fill the meter. No session has a time budget since plan 51 (P5);
 * step 2 of that plan fills the meter by the session's kind instead.
 */
export const OPEN_SESSION_CARDS = 20;

/** The flower meter's value, 0 to 1: answers over a fixed count. */
export function sessionProgress(
  _session: Session,
  events: readonly ProgressEvent[],
  _nowMs: number,
): number {
  const raw = events.filter((e) => e.kind === "answer").length / OPEN_SESSION_CARDS;
  return Math.min(1, Math.max(0, raw));
}
