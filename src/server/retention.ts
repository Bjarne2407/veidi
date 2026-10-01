// Retention (plan 25, decision L4): who the daily job deletes or warns. One
// select per rule, a batch at a time, and the same rules as pure functions of
// `now`. The numbers live here; the clock lives with the job.
import { and, asc, gte, isNull, lt, lte, or, sql } from "drizzle-orm";

import type { db } from "@/server/db/client";
import { event, session, user } from "@/server/db/schema";

// Passed in, not imported: the job runs from the Worker's scheduled handler,
// outside a request, and picks its own connection.
type Database = typeof db;

// Kept as fragments of their own: in a select list Drizzle drops the table name
// from columns interpolated at the top level, and a bare `id` in here would be
// the session's or event's.
const newestSession = sql`(select max(${session.updatedAt}) from ${session} where ${session.userId} = ${user.id})`;
const newestEvent = sql`(select max(${event.at}) from ${event} where ${event.userId} = ${user.id})`;

// The latest of sign-up, newest session and newest event. Better Auth's columns
// are timestamps without a zone holding UTC (Drizzle writes them that way),
// event.at is a timestamptz: naming the zone keeps the comparison right
// whatever the connection's TimeZone is. greatest() skips nulls.
const lastActivity =
  sql<Date>`greatest(${user.createdAt} at time zone 'UTC', ${newestSession} at time zone 'UTC', ${newestEvent})`.mapWith(
    event.at,
  );

const isGuest = sql`${user.isAnonymous} is true`;
// A null is_anonymous is an account.
const isAccount = sql`${user.isAnonymous} is not true`;

// A cutoff as an instant, independent of how the driver would format a Date.
const instant = (date: Date) => sql`${date.toISOString()}::timestamptz`;

// Oldest first, so a batch is the same rows until they are handled.
const oldestFirst = [asc(lastActivity), asc(user.id)];

// Guests whose last activity is at or before `inactiveSince`.
export async function findStaleGuests(database: Database, inactiveSince: Date, limit: number) {
  return database
    .select({ id: user.id, lastActivity })
    .from(user)
    .where(and(isGuest, lte(lastActivity, instant(inactiveSince))))
    .orderBy(...oldestFirst)
    .limit(limit);
}

// Accounts whose last activity is at or before `inactiveSince` and that have
// not been warned since: activity after a warning makes the warning void.
export async function findAccountsToWarn(database: Database, inactiveSince: Date, limit: number) {
  return database
    .select({
      id: user.id,
      email: user.email,
      lastActivity,
      retentionWarnedAt: user.retentionWarnedAt,
    })
    .from(user)
    .where(
      and(
        isAccount,
        lte(lastActivity, instant(inactiveSince)),
        or(isNull(user.retentionWarnedAt), lt(user.retentionWarnedAt, lastActivity)),
      ),
    )
    .orderBy(...oldestFirst)
    .limit(limit);
}

// Accounts whose last activity is at or before `inactiveSince`, warned at or
// before `warnedBefore`, and not active since that warning.
export async function findAccountsToDelete(
  database: Database,
  cutoffs: { inactiveSince: Date; warnedBefore: Date },
  limit: number,
) {
  return database
    .select({ id: user.id, lastActivity, retentionWarnedAt: user.retentionWarnedAt })
    .from(user)
    .where(
      and(
        isAccount,
        lte(lastActivity, instant(cutoffs.inactiveSince)),
        gte(user.retentionWarnedAt, lastActivity),
        lte(user.retentionWarnedAt, instant(cutoffs.warnedBefore)),
      ),
    )
    .orderBy(...oldestFirst)
    .limit(limit);
}

const GUEST_INACTIVE_DAYS = 30;
const ACCOUNT_INACTIVE_MONTHS = 12;
const WARNING_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// Days are exact 24 hours.
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

// The same day and time of day in UTC, `months` calendar months earlier. A day
// that month doesn't have becomes its last one (Feb 29 -> Feb 28, Mar 31 ->
// Feb 28 or 29), never the next month's first: the cutoff may only move back,
// so nobody is deleted before their full months are over.
function monthsBefore(date: Date, months: number) {
  const result = new Date(date.getTime());
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const daysInMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), daysInMonth));
  return result;
}

// The cutoffs the three selects take, as of `now`. The warning cutoff is the
// deletion cutoff plus the warning period: 12 months back first, then 14 days
// forward.
export function retentionCutoffs(now: Date) {
  const accountInactiveSince = monthsBefore(now, ACCOUNT_INACTIVE_MONTHS);
  return {
    guestInactiveSince: addDays(now, -GUEST_INACTIVE_DAYS),
    warnInactiveSince: addDays(accountInactiveSince, WARNING_DAYS),
    deleteInactiveSince: accountInactiveSince,
    warnedBefore: addDays(now, -WARNING_DAYS),
  };
}

interface RetentionSubject {
  lastActivity: Date;
  isGuest: boolean;
  warnedAt: Date | null;
}

// What the job does with one user as of `now`: the selects' conditions again,
// for a second look at each candidate before acting. Guests are never warned.
// An account is never deleted unwarned: one already past the 12 months is
// warned first and goes 14 days later.
export function retentionAction(
  now: Date,
  { lastActivity, isGuest, warnedAt }: RetentionSubject,
): "keep" | "warn" | "delete" {
  const cutoffs = retentionCutoffs(now);
  const inactiveSince = (cutoff: Date) => lastActivity.getTime() <= cutoff.getTime();

  if (isGuest) return inactiveSince(cutoffs.guestInactiveSince) ? "delete" : "keep";
  // Activity after a warning makes the warning void.
  if (warnedAt === null || warnedAt.getTime() < lastActivity.getTime()) {
    return inactiveSince(cutoffs.warnInactiveSince) ? "warn" : "keep";
  }
  const warningIsOver = warnedAt.getTime() <= cutoffs.warnedBefore.getTime();
  return inactiveSince(cutoffs.deleteInactiveSince) && warningIsOver ? "delete" : "keep";
}

// The day the warning mail names: from then on the delete rule can fire.
export function deletionDateAfterWarning(warnedAt: Date) {
  return addDays(warnedAt, WARNING_DAYS);
}
