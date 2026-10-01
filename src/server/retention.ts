// Retention (plan 25, decision L4): who the daily job deletes or warns. One
// select per rule, a batch at a time, and the same rules as pure functions of
// `now`. The numbers live here; the clock lives with the job.
import {
  and,
  asc,
  DrizzleQueryError,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";

import type { db } from "@/server/db/client";
import { event, session, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { retentionWarningMail, sendMail } from "@/server/mail";

// Passed in, not imported: the job runs from the Worker's scheduled handler,
// outside a request, and picks its own connection.
type Database = typeof db;

// Kept as fragments of their own: in a select list Drizzle drops the table name
// from columns interpolated at the top level, and a bare `id` in here would be
// the session's or event's.
const newestSession = sql`(select max(${session.updatedAt}) from ${session} where ${session.userId} = ${user.id})`;
const newestEvent = sql`(select max(${event.at}) from ${event} where ${event.userId} = ${user.id})`;

// The latest of sign-up, last login, newest session and newest event. The last
// login is user.last_seen_at, stamped when a session is created (auth/index.ts):
// sign-out deletes the session row, and a login must still count. Better Auth's
// columns are timestamps without a zone holding UTC (Drizzle writes them that
// way), last_seen_at and event.at are timestamptz: naming the zone keeps the
// comparison right whatever the connection's TimeZone is. greatest() skips nulls.
const lastActivity =
  sql<Date>`greatest(${user.createdAt} at time zone 'UTC', ${user.lastSeenAt}, ${newestSession} at time zone 'UTC', ${newestEvent})`.mapWith(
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

// A batch is one select and one delete, and a rule stops after a few of them:
// the job runs once a day on Workers Free, where a run gets little CPU and few
// subrequests. A backlog drains over the next days.
export const RETENTION_BATCH_SIZE = 100;
export const RETENTION_MAX_BATCHES = 3;

interface DeleteCandidate {
  id: string;
  lastActivity: Date;
  warnedAt: Date | null;
}

// One delete rule: fetch a batch, look at every candidate a second time, delete
// the batch's users in one statement. Deleting the user row is the whole
// delete, as in "delete my account": sessions, accounts, events, settings and
// reports go by cascade.
async function deleteInBatches(
  database: Database,
  now: Date,
  rule: { name: string; isGuest: boolean; find: (limit: number) => Promise<DeleteCandidate[]> },
) {
  let deleted = 0;
  let skipped = 0;
  for (let batch = 0; batch < RETENTION_MAX_BATCHES; batch += 1) {
    const candidates = await rule.find(RETENTION_BATCH_SIZE);
    const ids = candidates
      .filter(
        ({ lastActivity, warnedAt }) =>
          retentionAction(now, { lastActivity, isGuest: rule.isGuest, warnedAt }) === "delete",
      )
      .map((candidate) => candidate.id);
    const skippedHere = candidates.length - ids.length;
    if (skippedHere > 0) {
      console.error("[retention] the select and the rule disagree, rows skipped", {
        rule: rule.name,
        skipped: skippedHere,
      });
    }
    if (ids.length > 0) {
      const gone = await database
        .delete(user)
        .where(inArray(user.id, ids))
        .returning({ id: user.id });
      deleted += gone.length;
    }
    skipped += skippedHere;
    // A skipped row is still there and would head the next batch too: leave
    // the rest of this rule to the next run.
    if (candidates.length < RETENTION_BATCH_SIZE || skippedHere > 0) break;
  }
  return { deleted, skipped };
}

// Warnings are one batch per run, and a small one: every warning is a mail, a
// Workers Free run gets 50 subrequests, and Brevo Free sends 300 mails a day,
// login codes included. A backlog drains over the next days.
export const RETENTION_MAX_WARNINGS = 20;

// The warning rule: mail every account that is due, then mark it warned. In
// that order: a mail that fails leaves the account unwarned, so the next run
// tries again and nobody is deleted without a mail. No second batch, which
// would fetch the failed ones again.
async function warnAccounts(database: Database, now: Date, inactiveSince: Date) {
  const candidates = await findAccountsToWarn(database, inactiveSince, RETENTION_MAX_WARNINGS);
  const mail = retentionWarningMail(deletionDateAfterWarning(now), env.CONTACT_EMAIL);
  const counts = { warned: 0, failed: 0, skipped: 0 };
  for (const { id, email, lastActivity, retentionWarnedAt: warnedAt } of candidates) {
    if (retentionAction(now, { lastActivity, isGuest: false, warnedAt }) !== "warn") {
      counts.skipped += 1;
      continue;
    }
    try {
      await sendMail({ to: email, ...mail });
    } catch (error) {
      counts.failed += 1;
      console.error("[retention] warning mail not sent, the next run tries again", {
        reason: error instanceof Error ? error.message : "unknown",
      });
      continue;
    }
    await database.update(user).set({ retentionWarnedAt: now }).where(eq(user.id, id));
    counts.warned += 1;
  }
  if (counts.skipped > 0) {
    console.error("[retention] the select and the rule disagree, rows skipped", {
      rule: "warnings",
      skipped: counts.skipped,
    });
  }
  return counts;
}

// The daily job. Returns counts only: the scheduled handler logs them, and logs
// must not hold ids or addresses.
export async function runRetention(database: Database, now: Date) {
  const cutoffs = retentionCutoffs(now);

  const guests = await deleteInBatches(database, now, {
    name: "guests",
    isGuest: true,
    find: async (limit) => {
      const rows = await findStaleGuests(database, cutoffs.guestInactiveSince, limit);
      return rows.map((row) => ({ ...row, warnedAt: null }));
    },
  });

  // Before the account deletes, though an account warned in this run is never
  // deleted in it: its 14 days start now.
  const warnings = await warnAccounts(database, now, cutoffs.warnInactiveSince);

  const accounts = await deleteInBatches(database, now, {
    name: "accounts",
    isGuest: false,
    find: async (limit) => {
      const rows = await findAccountsToDelete(
        database,
        { inactiveSince: cutoffs.deleteInactiveSince, warnedBefore: cutoffs.warnedBefore },
        limit,
      );
      return rows.map((row) => ({ ...row, warnedAt: row.retentionWarnedAt }));
    },
  });

  return {
    guestsDeleted: guests.deleted,
    accountsWarned: warnings.warned,
    warningsFailed: warnings.failed,
    accountsDeleted: accounts.deleted,
    skipped: guests.skipped + warnings.skipped + accounts.skipped,
  };
}

// What a failed run may log. Drizzle's message quotes the statement's
// parameters, user ids among them; the driver's reason underneath does not.
function failureReason(error: unknown) {
  const source = error instanceof DrizzleQueryError ? error.cause : error;
  return source instanceof Error ? source.message : "unknown";
}

// One scheduled run (worker.ts): the job as of the trigger's time, its counts
// in the log. A failure is logged and thrown on without the original error,
// which the platform would log whole, so the run still shows as failed.
export async function runScheduledRetention(database: Database, scheduledTime: number) {
  try {
    console.info("[retention] run finished", await runRetention(database, new Date(scheduledTime)));
  } catch (error) {
    const reason = failureReason(error);
    console.error("[retention] run failed", { reason });
    throw new Error(`retention run failed: ${reason}`);
  }
}
