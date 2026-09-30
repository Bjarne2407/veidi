// The day-one gate (A4): a guest may try for the day of their first event,
// then must save their progress before anything else.
import type { DayKey, ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";

export const GATE_TITLE = "Save your progress to keep learning";

/** The earliest day with an event, or null before the first one. Keys sort as text. */
export function firstDay(state: ProgressState): DayKey | null {
  const keys = [...Object.keys(state.days), ...Object.values(state.lessons)];
  return keys.reduce<DayKey | null>((min, k) => (min === null || k < min ? k : min), null);
}

/** True when the first event's day is before today (4 am rollover, device offset). */
export function isGateDue(state: ProgressState, nowMs: number, offsetMin: number): boolean {
  const first = firstDay(state);
  return first !== null && first < dayKey(nowMs, offsetMin);
}

/** Today's offset from the device clock; `0 - x` avoids -0 (A15). */
export function deviceOffsetMin(nowMs: number): number {
  return 0 - new Date(nowMs).getTimezoneOffset();
}
