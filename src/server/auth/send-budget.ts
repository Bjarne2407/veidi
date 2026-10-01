// The day's mail budget (L3): Veidi's own count of the code mails of a budget
// day, in rate_limit rows that hold counts only. 270 a day, so 30 of Brevo's 300
// stay for admin and retention mails, and at most 150 of them for addresses
// without an account, so the rest stays for people who have one.
import { and, eq, sql, TransactionRollbackError } from "drizzle-orm";

import { db } from "@/server/db/client";
import { rateLimit, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { failureReason } from "@/server/failure-reason";
import { sendMail } from "@/server/mail";

// Brevo's daily quota is taken to reset at midnight in this zone. An assumption
// Bjarne checks in his Brevo account: Brevo's page on the free plan states the
// daily limit but not the zone it resets in.
// https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
const BREVO_RESET_ZONE = "Europe/Paris";
// Veidi's day starts this long before Brevo's.
const RESET_LEAD_MS = 30 * 60 * 1000;

const BUDGET_MAX = 270;
const NEW_ADDRESS_MAX = 150;
// The counts at 50, 80 and 100 % of the budget. Each gets one log line a day,
// and the 80 % one a mail to the operator.
const MARKS = [
  { row: "log50", percent: 50, at: 135 },
  { row: "log80", percent: 80, at: 216 },
  { row: "alert", percent: 80, at: 216 },
  { row: "log100", percent: 100, at: BUDGET_MAX },
] as const;

const zoneDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: BREVO_RESET_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const zoneClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: BREVO_RESET_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// The budget day `now` falls in, as the date (YYYY-MM-DD) of the Brevo day it
// runs ahead of: it starts 30 minutes before that date's midnight in the zone.
export function budgetDay(now: number): string {
  return zoneDate.format(now + RESET_LEAD_MS);
}

// What the zone's clock shows at `at`, read as if it were UTC, in ms.
function zoneWallTime(at: number): number {
  const shown: Record<string, number> = {};
  for (const part of zoneClock.formatToParts(at)) shown[part.type] = Number(part.value);
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = shown;
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

// When the budget day of `now` ends and the next one starts: 30 minutes before
// the zone's next midnight. 24 hours after it started, or 23 or 25 on the two
// dates the zone changes its clock. Every budget row holds it as `lastRequest`,
// so a retention run inside the day never deletes one.
export function budgetDayEnd(now: number): number {
  const shown = new Date(zoneWallTime(now + RESET_LEAD_MS));
  const wall = Date.UTC(shown.getUTCFullYear(), shown.getUTCMonth(), shown.getUTCDate() + 1);
  // The next date's midnight on the zone's clock, moved by the zone's offset
  // there. Twice, in case the first guess lands on the other side of a change.
  const offsetAt = (at: number) => zoneWallTime(at) - at;
  const midnight = wall - offsetAt(wall - offsetAt(wall));
  return midnight - RESET_LEAD_MS;
}

// The rate_limit keys of the budget day of `now`: the two counts and the rows
// that mark a log line or the alert as done. No personal data.
export function budgetKeys(now: number) {
  const prefix = `budget:${budgetDay(now)}`;
  return {
    all: `${prefix}:all`,
    new: `${prefix}:new`,
    alert: `${prefix}:alert`,
    log50: `${prefix}:log50`,
    log80: `${prefix}:log80`,
    log100: `${prefix}:log100`,
  };
}

// The rate_limit key that counts every code mailed in the budget day of `now`.
export function budgetAllKey(now: number): string {
  return budgetKeys(now).all;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Raises a count by one unless it is at `max`: one statement, so the count
// never passes the cap and a refusal changes nothing. Null when refused.
async function raise(tx: Transaction, key: string, max: number, end: number) {
  const rows = await tx
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: end })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: { count: sql`${rateLimit.count} + 1`, lastRequest: end },
      setWhere: sql`${rateLimit.count} < ${max}`,
    })
    .returning({ count: rateLimit.count });
  return rows[0]?.count ?? null;
}

// Whether a saved account has this address. A guest's row does not count.
async function hasAccount(email: string): Promise<boolean> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, email), sql`${user.isAnonymous} is not true`))
    .limit(1);
  return rows.length > 0;
}

// Counts one code mail in the day's budget. An address without an account
// counts in both rows, in one transaction: when the day's total is full its
// new-address count is rolled back, so a refused send raises neither. Returns
// the day's total with this mail, or null when either cap refused it.
async function countSend(isNew: boolean, keys: { all: string; new: string }, end: number) {
  try {
    return await db.transaction(async (tx) => {
      if (isNew && (await raise(tx, keys.new, NEW_ADDRESS_MAX, end)) === null) return null;
      return (await raise(tx, keys.all, BUDGET_MAX, end)) ?? tx.rollback();
    });
  } catch (error) {
    if (error instanceof TransactionRollbackError) return null;
    throw error;
  }
}

function alertMail(all: number, toNew: number): { subject: string; text: string; html: string } {
  const text = `Veidi has sent ${all} of today's ${BUDGET_MAX} code mails, ${toNew} of them to addresses without an account (limit ${NEW_ADDRESS_MAX}).`;
  return { subject: "Code mails at 80 % of today's budget", text, html: `<p>${text}</p>` };
}

// The log lines and the alert that are due at this count and not yet done
// today. Each has a marker row; one insert that skips the rows that exist
// decides, so of two sends that cross a mark together only one reports it.
// Counts only, never an address.
async function reportMarks(all: number, now: number): Promise<void> {
  const keys = budgetKeys(now);
  const reached = MARKS.filter((mark) => all >= mark.at);
  if (reached.length === 0) return;
  const end = budgetDayEnd(now);
  const inserted = await db
    .insert(rateLimit)
    .values(
      reached.map((mark) => {
        return { id: crypto.randomUUID(), key: keys[mark.row], count: 1, lastRequest: end };
      }),
    )
    .onConflictDoNothing({ target: rateLimit.key })
    .returning({ key: rateLimit.key });
  const due = new Set(inserted.map((row) => row.key));
  if (due.size === 0) return;
  const rows = await db
    .select({ count: rateLimit.count })
    .from(rateLimit)
    .where(eq(rateLimit.key, keys.new));
  const counts = {
    day: budgetDay(now),
    sent: all,
    toNewAddresses: rows[0]?.count ?? 0,
    max: BUDGET_MAX,
  };
  for (const mark of reached) {
    if (!due.has(keys[mark.row])) continue;
    if (mark.row !== "alert") {
      console.info(`[send-budget] code mails at ${mark.percent} % of the day's budget`, counts);
    } else if (env.OPERATOR_EMAIL === undefined) {
      console.info("[send-budget] no OPERATOR_EMAIL, alert not mailed", counts);
    } else {
      await sendMail({ to: env.OPERATOR_EMAIL, ...alertMail(all, counts.toNewAddresses) });
    }
  }
}

// Counts one code mail for `email` (lowercased, as Better Auth looks it up) in
// the day's budget. Returns null when it may be mailed, otherwise the seconds
// until the budget day ends, for the limiter's 429. An address with an account
// is refused only when the day's total is used up. The mail is counted by now,
// so a failed log line or alert is logged and does not fail the request.
export async function consumeBudgetSend(email: string, now: number): Promise<number | null> {
  const end = budgetDayEnd(now);
  const all = await countSend(!(await hasAccount(email)), budgetKeys(now), end);
  if (all === null) return Math.ceil((end - now) / 1000);
  try {
    await reportMarks(all, now);
  } catch (error) {
    console.error("[send-budget] budget alert or log line failed", {
      reason: failureReason(error),
    });
  }
  return null;
}
