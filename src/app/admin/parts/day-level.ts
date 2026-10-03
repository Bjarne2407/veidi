export type DayLevel = 0 | 1 | 2 | 3 | 4;

// Whole minutes in a day to a shade: 0, 1-3, 4-7, 8-14, 15 and more.
export function dayLevel(minutes: number): DayLevel {
  if (minutes >= 15) return 4;
  if (minutes >= 8) return 3;
  if (minutes >= 4) return 2;
  if (minutes >= 1) return 1;
  return 0;
}
