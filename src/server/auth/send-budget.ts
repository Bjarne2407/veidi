// The day's mail budget (L3). So far only the names of its rows: the budget
// day and the key that counts every mailed code.

// Brevo's daily quota is taken to reset at midnight in this zone; step 4 of
// plan 32 confirms the source.
const BREVO_RESET_ZONE = "Europe/Paris";
// Veidi's day starts this long before Brevo's.
const RESET_LEAD_MS = 30 * 60 * 1000;

const zoneDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: BREVO_RESET_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The budget day `now` falls in, as the date (YYYY-MM-DD) of the Brevo day it
// runs ahead of: it starts 30 minutes before that date's midnight in the zone.
export function budgetDay(now: number): string {
  return zoneDate.format(now + RESET_LEAD_MS);
}

// The rate_limit key that counts every code mailed in the budget day of `now`.
export function budgetAllKey(now: number): string {
  return `budget:${budgetDay(now)}:all`;
}
