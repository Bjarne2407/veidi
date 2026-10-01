// Admin users list, ban and delete (plan 16). One SQL statement per function,
// but the delete: it also removes what names the email (email-leftovers.ts).
import { eq, sql } from "drizzle-orm";

import { deleteEmailLeftovers } from "@/server/auth/email-leftovers";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

export interface AdminUser {
  id: string;
  /** Label of the invite the user joined through; null without one. */
  label: string | null;
  /** Null for a guest. */
  email: string | null;
  isGuest: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  streak: number;
  daysActive: number;
  answers: number;
  /** Unit of the furthest lesson the user has a lesson event for; null before the first. */
  currentUnit: number | null;
  isBanned: boolean;
}

interface UserRow extends Record<string, unknown> {
  id: string;
  label: string | null;
  email: string;
  is_guest: boolean;
  joined_at: Date;
  last_at: Date | null;
  streak: number;
  days_active: number;
  answers: number;
  current_unit: number | null;
  is_banned: boolean;
}

// The app's day (src/domain/days.ts dayKey): the event's own offset_min, minus the
// 4 am rollover, read in UTC.
const EVENT_DAY = sql`((at at time zone 'UTC') + offset_min * interval '1 minute' - interval '4 hours')::date`;

// The app's "today" for a user: `now` read at the offset of the user's latest event.
const TODAY = (now: Date) =>
  sql`((cast(${now.toISOString()} as timestamptz) at time zone 'UTC')
    + p.last_offset * interval '1 minute' - interval '4 hours')::date`;

// The per-user numbers of the progress log, as CTEs of the list query.
const USER_STATS = sql`
    with per_user as (
      select user_id,
        count(*) filter (where kind = 'answer')::int as answers,
        max(at) as last_at,
        (array_agg(offset_min order by at desc, id desc))[1] as last_offset,
        -- At most 4 digits: ref is client-supplied, and a longer number would overflow the int cast
        -- and fail the whole list. A longer ref does not match and counts as no unit.
        max(substring(ref from '^u([0-9]{1,4})-')::int) filter (where kind = 'lesson') as current_unit
      from event
      group by user_id
    ), per_day as (
      select user_id, ${EVENT_DAY} as day,
        bool_or(kind = 'time' and coalesce((data->>'ms')::numeric, 0) > 0) as practised
      from event
      group by user_id, day
    ), day_counts as (
      select user_id, count(*)::int as days_active
      from per_day
      group by user_id
    ), latest_run as (
      select distinct on (user_id) user_id, last_day, len
      from (
        select user_id, max(day) as last_day, count(*)::int as len
        from (
          select user_id, day,
            day - (row_number() over (partition by user_id order by day))::int as run
          from per_day
          where practised
        ) numbered
        group by user_id, run
      ) runs
      order by user_id, last_day desc
    )
  `;

// Newest joined first, with the numbers of the progress log, in one statement.
//
// Streak follows stats.ts streak(): consecutive days with practice (a `time` event,
// which is what adds practiceMs), alive while the last such day is today or yesterday.
// A practice day after "today" (clock ahead, changed offset) gives 0, as the domain's
// streak() only counts back from today or yesterday.
// Gaps and islands over the distinct practice days: day minus its row number is
// constant inside a run. Days active counts distinct days with any event.
//
// "Today" is the day of `now` read at the offset of the user's latest event, the
// closest thing to the device's current offset that the server knows.
export async function listUsers(now: Date): Promise<AdminUser[]> {
  const result = await db.execute<UserRow>(sql`
    ${USER_STATS}
    select u.id, i.label, u.email,
      coalesce(u.is_anonymous, false) as is_guest,
      -- timestamp without time zone, stored as UTC wall clock (what drizzle reads it as)
      u.created_at at time zone 'UTC' as joined_at,
      p.last_at,
      case
        when r.last_day between ${TODAY(now)} - 1 and ${TODAY(now)}
        then r.len else 0
      end as streak,
      coalesce(d.days_active, 0) as days_active,
      coalesce(p.answers, 0) as answers,
      p.current_unit,
      coalesce(u.banned, false) as is_banned
    from "user" u
    left join invite i on i.code = u.invite_code
    left join per_user p on p.user_id = u.id
    left join day_counts d on d.user_id = u.id
    left join latest_run r on r.user_id = u.id
    order by u.created_at desc, u.id
  `);
  return result.rows.map((row) => ({
    id: row.id,
    label: row.label,
    email: row.is_guest ? null : row.email,
    isGuest: row.is_guest,
    joinedAt: new Date(row.joined_at).toISOString(),
    lastActiveAt: row.last_at ? new Date(row.last_at).toISOString() : null,
    streak: row.streak,
    daysActive: row.days_active,
    answers: row.answers,
    currentUnit: row.current_unit,
    isBanned: row.is_banned,
  }));
}

// Ban or unban in one statement. The same columns Better Auth's banUser writes
// (its session hook refuses a banned user a new session), plus the user's sessions
// deleted at once so a ban takes effect on the next request. Null for an unknown id.
export async function setUserBanned(
  id: string,
  isBanned: boolean,
  reason: string | undefined,
): Promise<{ id: string; isBanned: boolean } | null> {
  const result = await db.execute<{ id: string }>(sql`
    with target as (
      update "user"
      set banned = ${isBanned}, ban_reason = ${isBanned ? (reason ?? null) : null},
        ban_expires = null, updated_at = now()
      where id = ${id}
      returning id
    ), ended as (
      delete from session
      where user_id in (select id from target) and cast(${isBanned} as boolean)
    )
    select id from target
  `);
  return result.rows[0] ? { id, isBanned } : null;
}

// Cascades to sessions, accounts, events, settings and reports. The send counter and a pending
// sign-in code name the email without a foreign key and go in the same transaction, as in
// "delete my account". False for an unknown id.
export async function deleteUser(id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx.delete(user).where(eq(user.id, id)).returning({ email: user.email });
    await deleteEmailLeftovers(
      tx,
      rows.map((row) => row.email),
    );
    return rows.length > 0;
  });
}
