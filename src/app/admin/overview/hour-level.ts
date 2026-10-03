import type { DayLevel } from "../parts/day-level";

// Hour counts in four equal steps up to the busiest hour; 0 only for an empty hour.
export function hourLevel(count: number, busiest: number): DayLevel {
  if (count <= 0 || busiest <= 0) return 0;
  const level = Math.ceil((4 * count) / busiest);
  if (level >= 4) return 4;
  return level >= 2 ? (level === 3 ? 3 : 2) : 1;
}
