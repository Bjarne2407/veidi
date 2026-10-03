const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// "12 min ago", "3 hours ago", "Yesterday", "3 days ago", by elapsed time, rounded down.
export function timeAgo(then: Date | number, now: Date | number): string {
  const ms = Number(now) - Number(then);
  if (ms < HOUR) return `${Math.max(1, Math.floor(ms / MIN))} min ago`;
  if (ms < DAY) {
    const h = Math.floor(ms / HOUR);
    return h === 1 ? "1 hour ago" : `${h} hours ago`;
  }
  const d = Math.floor(ms / DAY);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}
