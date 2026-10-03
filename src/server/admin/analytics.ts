// Admin analytics (plan 17). One SQL statement per function.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

export interface AnalyticsTiles {
  users: number;
  activeToday: number;
  active7Days: number;
  answersToday: number;
  openReports: number;
}

interface TilesRow extends Record<string, unknown> {
  users: number;
  active_today: number;
  active_7_days: number;
  answers_today: number;
  open_reports: number;
}

// The app's day of an event: its own offset_min, minus the 4 am rollover, read in UTC.
// The same expression as EVENT_DAY in users.ts (not exported there); see src/domain/days.ts dayKey.
export const EVENT_DAY = sql`((at at time zone 'UTC') + offset_min * interval '1 minute' - interval '4 hours')::date`;

// The one "today" of the whole analytics page, as a CTE named `today` with the columns
// `day` and `offset_min`: `now` read at the offset_min of the most recent event in the
// whole log (offset 0 for an empty log), minus the 4 am rollover. Put it first in a `with`
// list and cross join `today` where a query needs the day.
export const todayCte = (now: Date) => sql`today as (
    select ((cast(${now.toISOString()} as timestamptz) at time zone 'UTC')
      + o.offset_min * interval '1 minute'
      - interval '4 hours')::date as day,
      o.offset_min
    from (select coalesce((select offset_min from event order by at desc, id desc limit 1), 0)
      as offset_min) o
  )`;

// The app day a `user` row was created on: created_at (stored as UTC) read at the offset of
// `today` (a user row has no offset_min), minus the 4 am rollover. Use it in a query that
// has the `today` CTE joined as `t`, with the user table aliased as `u`.
export const USER_CREATED_DAY = sql`((u.created_at at time zone 'UTC' at time zone 'UTC')
  + t.offset_min * interval '1 minute' - interval '4 hours')::date`;

// users: every row in `user`, guests and saved. Active: distinct users with an event on
// the app day (today, or today - 6 through today). Answers today: `answer` events on
// today. Open reports: `report` rows not resolved.
export async function analyticsTiles(now: Date): Promise<AnalyticsTiles> {
  const result = await db.execute<TilesRow>(sql`
    with ${todayCte(now)}, daily as (
      select user_id, kind, ${EVENT_DAY} as day
      from event
    )
    select
      (select count(*) from "user")::int as users,
      count(distinct d.user_id) filter (where d.day = t.day)::int as active_today,
      count(distinct d.user_id) filter (where d.day between t.day - 6 and t.day)::int as active_7_days,
      count(*) filter (where d.kind = 'answer' and d.day = t.day)::int as answers_today,
      (select count(*) from report where resolved_at is null)::int as open_reports
    from today t
    left join daily d on true
    group by t.day
  `);
  const row = result.rows[0];
  return {
    users: row?.users ?? 0,
    activeToday: row?.active_today ?? 0,
    active7Days: row?.active_7_days ?? 0,
    answersToday: row?.answers_today ?? 0,
    openReports: row?.open_reports ?? 0,
  };
}

export interface AnalyticsFunnel {
  invited: number;
  started: number;
  lessonOneDone: number;
  saved: number;
  backNextDay: number;
  activeAfter7Days: number;
}

interface FunnelRow extends Record<string, unknown> {
  invited: number;
  started: number;
  lesson_one_done: number;
  saved: number;
  back_next_day: number;
  active_after_7_days: number;
}

// A nested funnel: each stage counts only users who also meet every earlier stage, so the
// numbers never go up. Invited: a `user` row with invite_code set. Started: at least one
// event. Lesson 1 done: a `lesson` event whose ref is firstLessonId. Saved: not a guest
// (is_anonymous false or null). Back next day: an event on exactly the user's first app
// day + 1. Active after 7 days: an event on or after the user's first app day + 7.
export async function analyticsFunnel(firstLessonId: string): Promise<AnalyticsFunnel> {
  const result = await db.execute<FunnelRow>(sql`
    with daily as (
      select user_id, kind, ref, ${EVENT_DAY} as day
      from event
    ), first as (
      select user_id, min(day) as first_day from daily group by user_id
    ), per_user as (
      select
        f.first_day is not null as started,
        coalesce(bool_or(d.kind = 'lesson' and d.ref = ${firstLessonId}), false) as lesson_one,
        coalesce(u.is_anonymous, false) = false as saved,
        coalesce(bool_or(d.day = f.first_day + 1), false) as next_day,
        coalesce(bool_or(d.day >= f.first_day + 7), false) as week
      from "user" u
      left join first f on f.user_id = u.id
      left join daily d on d.user_id = u.id
      where u.invite_code is not null
      group by u.id, u.is_anonymous, f.first_day
    )
    select
      count(*)::int as invited,
      count(*) filter (where started)::int as started,
      count(*) filter (where started and lesson_one)::int as lesson_one_done,
      count(*) filter (where started and lesson_one and saved)::int as saved,
      count(*) filter (where started and lesson_one and saved and next_day)::int as back_next_day,
      count(*) filter (
        where started and lesson_one and saved and next_day and week
      )::int as active_after_7_days
    from per_user
  `);
  // An aggregate without group by always returns one row.
  const row = result.rows[0] ?? {
    invited: 0,
    started: 0,
    lesson_one_done: 0,
    saved: 0,
    back_next_day: 0,
    active_after_7_days: 0,
  };
  return {
    invited: row.invited,
    started: row.started,
    lessonOneDone: row.lesson_one_done,
    saved: row.saved,
    backNextDay: row.back_next_day,
    activeAfter7Days: row.active_after_7_days,
  };
}

export interface DailyActiveUsers {
  day: string;
  users: number;
}

interface DailyActiveRow extends Record<string, unknown> {
  day: string;
  users: number;
}

// Distinct users with an event on each app day, the 30 days ending on today (the same
// `today` as the tiles), oldest first. Days without events come back as 0. `day` is
// formatted in SQL so it never passes through a JS Date.
export async function dailyActiveUsers(now: Date): Promise<DailyActiveUsers[]> {
  const result = await db.execute<DailyActiveRow>(sql`
    with ${todayCte(now)}, active as (
      select ${EVENT_DAY} as day, count(distinct user_id)::int as users
      from event
      group by 1
    )
    select to_char(s.day, 'YYYY-MM-DD') as day, coalesce(a.users, 0)::int as users
    from today t
    cross join generate_series(t.day - 29, t.day, interval '1 day') as s(day)
    left join active a on a.day = s.day::date
    order by s.day
  `);
  return result.rows.map((row) => ({ day: row.day, users: row.users }));
}
