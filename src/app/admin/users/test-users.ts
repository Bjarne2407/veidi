import type { AdminDay } from "@/server/admin/users";

import type { UserRowProps } from "./user-row-props";

/** 30 app days ending 2026-10-03; the first `blank` are null (before the first day). */
function makeDays(blank: number, minutesOf: (i: number) => number = () => 0): (AdminDay | null)[] {
  return Array.from({ length: 30 }, (_, i) => {
    if (i < blank) return null;
    const date = new Date(Date.UTC(2026, 9, 3 - (29 - i)));
    const minutes = minutesOf(i);
    return { day: date.toISOString().slice(0, 10), minutes, answers: minutes * 7 };
  });
}

export const NOW = "2026-10-03T09:00:00.000Z";

// Rows that differ in every column, so a sort has one right order.
export const ANNA: UserRowProps = {
  id: "u-anna",
  label: "Anna from work",
  email: "anna@example.com",
  isGuest: false,
  joinedAt: "2026-08-01T10:00:00.000Z",
  streak: 5,
  daysActive: 12,
  answers: 340,
  currentUnit: 3,
  isBanned: false,
  days: makeDays(10, (i) => (i % 3 === 0 ? 20 : i % 3)),
  daysSinceActive: 0,
};
export const BO: UserRowProps = {
  id: "u-bo",
  label: null,
  email: "bo@example.com",
  isGuest: false,
  joinedAt: "2025-12-24T10:00:00.000Z",
  streak: 9,
  daysActive: 30,
  answers: 90,
  currentUnit: 7,
  isBanned: true,
  days: makeDays(0, () => 4),
  daysSinceActive: 1,
};
export const GUEST: UserRowProps = {
  id: "u-guest",
  label: "Library",
  email: null,
  isGuest: true,
  joinedAt: "2026-10-01T10:00:00.000Z",
  streak: 0,
  daysActive: 2,
  answers: 15,
  currentUnit: null,
  isBanned: false,
  days: makeDays(27, (i) => (i === 29 ? 0 : 2)),
  daysSinceActive: 5,
};
export const IDLE: UserRowProps = {
  id: "u-idle",
  label: null,
  email: "idle@example.com",
  isGuest: false,
  joinedAt: "2026-09-20T10:00:00.000Z",
  streak: 0,
  daysActive: 0,
  answers: 0,
  currentUnit: null,
  isBanned: false,
  days: makeDays(12),
  daysSinceActive: null,
};
