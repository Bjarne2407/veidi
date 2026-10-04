// Admin users list, ban and delete (plan 16). One SQL statement per function,
// but the delete: it also removes what names the email (email-leftovers.ts).
import { eq, sql } from "drizzle-orm";

import { deleteEmailLeftovers } from "@/server/auth/email-leftovers";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

import { EVENT_DAY, todayCte, USER_CREATED_DAY } from "./analytics";

/** One app day of a person: the practice minutes (rounded up) and the answers. */
export interface AdminDay {
  /** YYYY-MM-DD */
  day: string;
  minutes: number;
  answers: number;
}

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
  /** The 30 app days ending on today, oldest first; null before the person's first day. */
  days: (AdminDay | null)[];
  /** App day (YYYY-MM-DD) of the latest event; null without events. */
  lastActiveDay: string | null;
  /** Today minus lastActiveDay in app days; null without events. */
  daysSinceActive: number | null;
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
  days: (AdminDay | null)[];
  last_active_day: string | null;
  days_since_active: number | null;
}

// The per-user numbers of the progress log, as CTEs of the list query. `today` is the one
// today of the admin pages (analytics.ts todayCte).
const userStats = (now: Date) => sql`
    with ${todayCte(now)}, per_user as (
      select user_id,
        count(*) filter (where kind = 'answer')::int as answers,
        max(at) as last_at,
        -- At most 4 digits: ref is client-supplied, and a longer number would overflow the int cast
        -- and fail the whole list. A longer ref does not match and counts as no unit.
        max(substring(ref from '^u([0-9]{1,4})-')::int) filter (where kind = 'lesson') as current_unit
      from event
      -- Same cut as per_day: an event after now is no activity yet.
      where at <= cast(${now.toISOString()} as timestamptz)
      group by user_id
    ), per_day as (
      select user_id, ${EVENT_DAY} as day,
        count(*) filter (where kind = 'answer')::int as answers,
        -- Each slice counts at most one hour (3,600,000 ms): ms is written by the learner and
        -- the contract does not bound it, so one huge value must not overflow or dominate.
        coalesce(sum(least((data->>'ms')::numeric, 3600000)) filter (where kind = 'time'), 0) as ms
      from event
      -- A client clock running ahead must not count: an event after now is left out of the
      -- days, the streak and the last active day.
      where at <= cast(${now.toISOString()} as timestamptz)
      group by user_id, day
    ), day_counts as (
      select user_id, count(*)::int as days_active, max(day) as last_day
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
          -- A day earns the streak from 3 minutes (180,000 ms) of practice (decision P5).
          where ms >= 180000
        ) numbered
        group by user_id, run
      ) runs
      order by user_id, last_day desc
    )
  `;

// The 30-day strip per user, a CTE after userStats (needs today and per_day). See listUsers.
const stripCte = sql`strip as (
      select u.id as user_id,
        jsonb_agg(
          case when s.day < ${USER_CREATED_DAY} then null
          else jsonb_build_object(
            'day', to_char(s.day, 'YYYY-MM-DD'),
            'minutes', ceil(coalesce(pd.ms, 0) / 60000)::int,
            'answers', coalesce(pd.answers, 0)
          ) end
          order by s.day
        ) as days
      from "user" u
      cross join today t
      cross join generate_series(0, 29) as n
      cross join lateral (select t.day - 29 + n as day) s
      left join per_day pd on pd.user_id = u.id and pd.day = s.day
      group by u.id
    )
  `;

// Newest joined first, with the numbers of the progress log, in one statement.
//
// Streak: consecutive app days that earned the streak (180,000 ms of `time` events summed over
// the day), alive while the last such day is today or yesterday. Events are cut at `now`, but
// "today" is read at the offset of the newest event in the log, so a person whose offset is ahead
// of it can have a day after today: that counts as today (streak kept, 0 days since active, last
// active day clamped to today).
// Gaps and islands over the distinct streak days: day minus its row number is
// constant inside a run. Days active counts distinct days with any event.
//
// "Today" is the page's one today (todayCte): `now` read at the offset of the latest event in
// the whole log.
//
// days: the 30 app days ending on today, oldest first, null before the person's first day (the
// app day the account was created, USER_CREATED_DAY), otherwise the day with its practice
// minutes (the day's ms rounded up, so 1 ms is 1 minute) and answers, zeros on empty days.
// `day` is formatted in SQL so it never passes through a JS Date.
// The strip is built in one linear pass: users crossed with an integer series of 30 offsets (an
// estimate the planner gets right, unlike a per-user timestamp series, which pushed the cost over
// the JIT threshold), hash joined to per_day on (user_id, day), then aggregated per user.
export async function listUsers(now: Date): Promise<AdminUser[]> {
  const result = await db.execute<UserRow>(sql`
    ${userStats(now)}, ${stripCte}
    select u.id, i.label, u.email,
      coalesce(u.is_anonymous, false) as is_guest,
      -- timestamp without time zone, stored as UTC wall clock (what drizzle reads it as)
      u.created_at at time zone 'UTC' as joined_at,
      p.last_at,
      case
        when r.last_day >= t.day - 1
        then r.len else 0
      end as streak,
      coalesce(d.days_active, 0) as days_active,
      coalesce(p.answers, 0) as answers,
      p.current_unit,
      coalesce(u.banned, false) as is_banned,
      strip.days,
      -- case, not least/greatest: those skip a null and would turn no events into today
      to_char(case when d.last_day > t.day then t.day else d.last_day end, 'YYYY-MM-DD')
        as last_active_day,
      case when d.last_day > t.day then 0 else t.day - d.last_day end as days_since_active
    from "user" u
    cross join today t
    left join invite i on i.code = u.invite_code
    left join per_user p on p.user_id = u.id
    left join day_counts d on d.user_id = u.id
    left join latest_run r on r.user_id = u.id
    left join strip on strip.user_id = u.id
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
    days: row.days,
    lastActiveDay: row.last_active_day,
    daysSinceActive: row.days_since_active,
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
