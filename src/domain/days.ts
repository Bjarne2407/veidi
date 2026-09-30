// Calendar days with a 4 am rollover, like Anki: 01:30 still counts as the
// previous day. Ported from the old model.mjs. Local time is at + offsetMin
// (minutes east of UTC, stored on every event), read with UTC getters only,
// so the runtime's own zone never matters (decision A15). For "today", callers
// pass the device's current offset.
import type { DayKey } from "@/contracts/progress";

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const DAY_ROLLOVER_HOUR = 4;

const pad2 = (n: number): string => String(n).padStart(2, "0");

// Days since the epoch for a "YYYY-MM-DD" key, independent of time zone.
export function dayNumber(key: DayKey): number {
  const utcMs = Date.UTC(
    Number(key.slice(0, 4)),
    Number(key.slice(5, 7)) - 1,
    Number(key.slice(8, 10)),
  );
  return Math.round(utcMs / DAY_MS);
}

// The local calendar day that atMs belongs to at offsetMin, shifted back by
// the rollover.
export function dayKey(atMs: number, offsetMin: number): DayKey {
  const shifted = new Date(atMs + offsetMin * MINUTE_MS - DAY_ROLLOVER_HOUR * HOUR_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

// Whole calendar days from fromMs to toMs (negative if toMs is earlier), each
// read at its own offset.
export function daysBetween(
  fromMs: number,
  fromOffsetMin: number,
  toMs: number,
  toOffsetMin: number,
): number {
  return dayNumber(dayKey(toMs, toOffsetMin)) - dayNumber(dayKey(fromMs, fromOffsetMin));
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
