// The weekday name of an app day (YYYY-MM-DD), by calendar date, not the browser's zone.
export function weekdayOfDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}
