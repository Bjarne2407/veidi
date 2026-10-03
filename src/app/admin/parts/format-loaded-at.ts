// "Friday 30 October, 14:32": weekday, day, month, 24 hour time, no year.
export function formatLoadedAt(date: Date, timeZone?: string): string {
  const part = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone, ...opts }).format(date);
  const day = part({ weekday: "long", day: "numeric", month: "long" }).replace(/,/g, "");
  const time = part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${day}, ${time}`;
}
