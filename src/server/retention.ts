// Retention (plan 25, decision L4): who the daily job deletes or warns. One
// select per rule, a batch at a time, and the same rules as pure functions of
// `now`. The numbers live here; the clock lives with the job.
import { and, asc, eq, gte, inArray, isNull, lt, lte, not, or, type SQL, sql } from "drizzle-orm";

import { deleteEmailLeftovers } from "@/server/auth/email-leftovers";
import { GUEST_SIGN_IN_WINDOW_SECONDS } from "@/server/auth/rate-limit";
import type { db } from "@/server/db/client";
import { event, rateLimit, session, user, verification } from "@/server/db/schema";
import { env } from "@/server/env";
import { failureReason } from "@/server/failure-reason";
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
// Bans outlive retention: a banned account is never warned or deleted, or its
// address could sign up again with no ban. The ban is checked here, in the two
// account conditions below, not in retentionAction. A banned guest goes like
// any other guest. A null banned is not banned.
const notBanned = sql`${user.banned} is not true`;

// A cutoff as an instant, independent of how the driver would format a Date.
const instant = (date: Date) => sql`${date.toISOString()}::timestamptz`;

// Oldest first, so a batch is the same rows until they are handled.
const oldestFirst = [asc(lastActivity), asc(user.id)];

interface DeleteCutoffs {
  inactiveSince: Date;
  warnedBefore: Date;
}

// Each rule's condition, written once: its select takes it, and a delete rule's
// delete statement takes it again (deleteInBatches).
const staleGuest = (inactiveSince: Date) => and(isGuest, lte(lastActivity, instant(inactiveSince)));
const accountToWarn = (inactiveSince: Date) =>
  and(
    isAccount,
    notBanned,
    lte(lastActivity, instant(inactiveSince)),
    or(isNull(user.retentionWarnedAt), lt(user.retentionWarnedAt, lastActivity)),
  );
const accountToDelete = ({ inactiveSince, warnedBefore }: DeleteCutoffs) =>
  and(
    isAccount,
    notBanned,
    lte(lastActivity, instant(inactiveSince)),
    gte(user.retentionWarnedAt, lastActivity),
    lte(user.retentionWarnedAt, instant(warnedBefore)),
  );

// Guests whose last activity is at or before `inactiveSince`.
export async function findStaleGuests(database: Database, inactiveSince: Date, limit: number) {
  return database
    .select({ id: user.id, lastActivity })
    .from(user)
    .where(staleGuest(inactiveSince))
    .orderBy(...oldestFirst)
    .limit(limit);
}

// Accounts, not banned, whose last activity is at or before `inactiveSince` and
// that have not been warned since: activity after a warning makes the warning
// void.
export async function findAccountsToWarn(database: Database, inactiveSince: Date, limit: number) {
  return database
    .select({
      id: user.id,
      email: user.email,
      lastActivity,
      retentionWarnedAt: user.retentionWarnedAt,
    })
    .from(user)
    .where(accountToWarn(inactiveSince))
    .orderBy(...oldestFirst)
    .limit(limit);
}

// Accounts, not banned, whose last activity is at or before `inactiveSince`,
// warned at or before `warnedBefore`, and not active since that warning.
export async function findAccountsToDelete(
  database: Database,
  cutoffs: DeleteCutoffs,
  limit: number,
) {
  return database
    .select({ id: user.id, lastActivity, retentionWarnedAt: user.retentionWarnedAt })
    .from(user)
    .where(accountToDelete(cutoffs))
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

// A batch is one select and one transaction of three deletes, and a rule stops
// after a few of them: the job runs once a day on Workers Free, where a run
// gets little CPU and few subrequests. A backlog drains over the next days.
export const RETENTION_BATCH_SIZE = 100;
export const RETENTION_MAX_BATCHES = 3;

interface DeleteCandidate {
  id: string;
  lastActivity: Date;
  warnedAt: Date | null;
}

interface DeleteRule {
  name: string;
  isGuest: boolean;
  // The condition `find` selects by.
  due: SQL | undefined;
  find: (limit: number) => Promise<DeleteCandidate[]>;
}

// One delete rule: fetch a batch, look at every candidate a second time, delete
// the batch's users in one statement. The statement carries the rule's
// condition as well as the ids: a user who logged in, or an account that was
// banned, between the select and the delete stays. Deleting the user row is the
// delete, as in "delete my account": sessions, accounts, events, settings and
// reports go by cascade. The send counters and pending sign-in codes of the
// deleted users' emails have no foreign key (email-leftovers.ts) and go in two
// more statements, in one transaction with the delete: if they fail, the users
// are still there for the next run to find.
async function deleteInBatches(database: Database, now: Date, rule: DeleteRule) {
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
      deleted += await database.transaction(async (tx) => {
        const gone = await tx
          .delete(user)
          .where(and(inArray(user.id, ids), rule.due))
          .returning({ email: user.email });
        await deleteEmailLeftovers(
          tx,
          gone.map((row) => row.email),
        );
        return gone.length;
      });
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
// tries again and nobody is deleted without a mail. A mark that fails after its
// mail leaves the account unwarned too, and the next run mails it a second
// time: the safe direction. No second batch, which would fetch the failed ones
// again.
async function warnAccounts(database: Database, now: Date, inactiveSince: Date) {
  const candidates = await findAccountsToWarn(database, inactiveSince, RETENTION_MAX_WARNINGS);
  // Without a key sendMail logs the mail and returns: that is no mail, and the
  // address would be in the log. Nobody is mailed or marked.
  if (env.BREVO_API_KEY === undefined) {
    if (candidates.length > 0) {
      console.error("[retention] no BREVO_API_KEY, nobody warned", { due: candidates.length });
    }
    return { warned: 0, failed: candidates.length, skipped: 0 };
  }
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
        reason: failureReason(error),
      });
      continue;
    }
    try {
      await database.update(user).set({ retentionWarnedAt: now }).where(eq(user.id, id));
      counts.warned += 1;
    } catch (error) {
      counts.failed += 1;
      console.error("[retention] warning mailed but not marked, the next run mails again", {
        reason: failureReason(error),
      });
    }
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
    due: staleGuest(cutoffs.guestInactiveSince),
    find: async (limit) => {
      const rows = await findStaleGuests(database, cutoffs.guestInactiveSince, limit);
      return rows.map((row) => ({ ...row, warnedAt: null }));
    },
  });

  // Before the account deletes, though an account warned in this run is never
  // deleted in it: its 14 days start now.
  const warnings = await warnAccounts(database, now, cutoffs.warnInactiveSince);

  const accountCutoffs = {
    inactiveSince: cutoffs.deleteInactiveSince,
    warnedBefore: cutoffs.warnedBefore,
  };
  const accounts = await deleteInBatches(database, now, {
    name: "accounts",
    isGuest: false,
    due: accountToDelete(accountCutoffs),
    find: async (limit) => {
      const rows = await findAccountsToDelete(database, accountCutoffs, limit);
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

// The counters rate-limit.ts, send-budget.ts and the proof of work write, by
// key prefix: their `lastRequest` is the end of the row's window.
const holdsWindowEnd = sql`${rateLimit.key} ~ '^(addr-|net-|budget:|pow-used:|ba:)'`;

// Sign-in codes past their expiry and limiter counters whose window is over,
// whoever they belong to. Nothing else deletes them: Better Auth prunes codes
// only when somebody else's request comes by, and its limiter runs on our store
// (rate-limit.ts), so an address typed once could stay without end. A counter
// that holds its window's end goes once that is reached, so no window is cut
// short and none outlives the next run. Any other row is a plain one from
// before the hashed keys, holds its last request, and goes once it is older
// than the longest window of that time. One statement per table. Counts only.
async function pruneExpired(database: Database, now: Date) {
  const codes = await database
    .delete(verification)
    .where(lt(sql`${verification.expiresAt} at time zone 'UTC'`, instant(now)));
  const counters = await database
    .delete(rateLimit)
    .where(
      or(
        and(holdsWindowEnd, lte(rateLimit.lastRequest, now.getTime())),
        and(
          not(holdsWindowEnd),
          lt(rateLimit.lastRequest, now.getTime() - GUEST_SIGN_IN_WINDOW_SECONDS * 1000),
        ),
      ),
    );
  return { codesPruned: codes.rowCount ?? 0, countersPruned: counters.rowCount ?? 0 };
}

// One scheduled run (worker.ts): the prune and the job as of the trigger's
// time, their counts in the log. The prune goes first and its failure waits:
// neither half stops the other. A failure of either is logged and thrown on
// without the original error, which the platform would log whole, so the run
// still shows as failed.
export async function runScheduledRetention(database: Database, scheduledTime: number) {
  const now = new Date(scheduledTime);
  let pruned = {};
  let reason: string | undefined;
  try {
    pruned = await pruneExpired(database, now);
  } catch (error) {
    reason = failureReason(error);
    console.error("[retention] expired codes and counters not pruned", { reason });
  }
  try {
    console.info("[retention] run finished", { ...(await runRetention(database, now)), ...pruned });
  } catch (error) {
    reason = failureReason(error);
    console.error("[retention] run failed", { reason });
  }
  if (reason !== undefined) throw new Error(`retention run failed: ${reason}`);
}
