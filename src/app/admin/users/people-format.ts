const DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "1 Oct", with the year when it is not the year of `now`. */
export function formatJoined(joinedAt: string, now: Date): string {
  const joined = new Date(joinedAt);
  const sameYear = joined.getUTCFullYear() === now.getUTCFullYear();
  return (sameYear ? DAY_MONTH : DAY_MONTH_YEAR).format(joined);
}

/** "1 Oct" for an app day (YYYY-MM-DD). */
export function formatDay(day: string): string {
  return DAY_MONTH.format(new Date(`${day}T00:00:00Z`));
}

/** "Today", "Yesterday", "{n} days ago", "Never". */
export function formatLastActive(daysSinceActive: number | null): string {
  if (daysSinceActive === null) return "Never";
  if (daysSinceActive <= 0) return "Today";
  if (daysSinceActive === 1) return "Yesterday";
  return `${daysSinceActive} days ago`;
}
