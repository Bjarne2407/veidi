// Calendar days with a 4 am rollover, like Anki: 01:30 still counts as the
// previous day. Ported from the old model.mjs; reads the runtime's local time zone.
import type { DayKey } from "@/contracts/progress";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
export const DAY_ROLLOVER_HOUR = 4;

const pad2 = (n: number): string => String(n).padStart(2, "0");

// Days since the epoch for a "YYYY-MM-DD" key, independent of time zone.
function dayNumber(key: DayKey): number {
  const utcMs = Date.UTC(
    Number(key.slice(0, 4)),
    Number(key.slice(5, 7)) - 1,
    Number(key.slice(8, 10)),
  );
  return Math.round(utcMs / DAY_MS);
}

// The local calendar day that atMs belongs to, shifted back by the rollover.
export function dayKey(atMs: number): DayKey {
  const shifted = new Date(atMs - DAY_ROLLOVER_HOUR * HOUR_MS);
  return `${shifted.getFullYear()}-${pad2(shifted.getMonth() + 1)}-${pad2(shifted.getDate())}`;
}

// Whole calendar days from fromMs to toMs (negative if toMs is earlier).
export function daysBetween(fromMs: number, toMs: number): number {
  return dayNumber(dayKey(toMs)) - dayNumber(dayKey(fromMs));
}

// The key `days` calendar days after key (before, if negative).
export function addDaysKey(key: DayKey, days: number): DayKey {
  const utcMs = Date.UTC(
    Number(key.slice(0, 4)),
    Number(key.slice(5, 7)) - 1,
    Number(key.slice(8, 10)) + days,
  );
  return new Date(utcMs).toISOString().slice(0, 10);
}
