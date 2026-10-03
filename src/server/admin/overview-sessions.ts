// Admin overview, practice sessions (plan 45). One SQL statement per function.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

import { EVENT_DAY, todayCte } from "./analytics";

export interface PracticeHour {
  weekday: number;
  hour: number;
  count: number;
}

export interface LatestSession {
  userId: string;
  email: string | null;
  endedAt: string;
  ms: number;
  answers: number;
  startedLesson: boolean;
  unit: number | null;
}

// A session is a run of one user's `time` events (slices), ordered by at, where each slice
// starts (at - ms) at most 5 minutes after the slice before it ended (its at). A break of
// exactly 5:00 stays one session. The per-event values (app day) are computed here, before
// `today` is joined anywhere, so offset_min is never ambiguous.
// Each slice counts at most one hour (3600000 ms): ms is written by the learner and the
// contract does not bound it, so one huge value must not overflow the timestamp maths.
// Columns: user_id, first_start, last_at, last_offset_min, last_day, ms.
const SESSIONS = sql`slices as (
    select user_id, id, at, offset_min, ${EVENT_DAY} as day, least((data->>'ms')::bigint, 3600000) as ms
    from event
    where kind = 'time'
  ), linked as (
    select *, lag(at) over w as prev_at
    from slices
    window w as (partition by user_id order by at, id)
  ), numbered as (
    select *, sum(case
        when prev_at is null or at - ms * interval '1 millisecond' - prev_at > interval '5 minutes'
        then 1 else 0 end)
      over (partition by user_id order by at, id) as n
    from linked
  ), sessions as (
    select
      user_id,
      min(at - ms * interval '1 millisecond') as first_start,
      max(at) as last_at,
      (array_agg(offset_min order by at desc, id desc))[1] as last_offset_min,
      (array_agg(day order by at desc, id desc))[1] as last_day,
      sum(ms)::bigint as ms
    from numbered
    group by user_id, n
  )`;

interface PracticeHourRow extends Record<string, unknown> {
  weekday: number;
  hour: number;
  count: number;
}

// Sessions of the last 30 app days (the last slice's day, today - 29 through today), counted
// by the weekday (1 = Monday ... 7 = Sunday) and hour (0-23) of the last slice's at on the
// learner's plain local clock (its own offset_min, no 4 am shift). Only cells with sessions.
export async function practiceHours(now: Date): Promise<PracticeHour[]> {
  const result = await db.execute<PracticeHourRow>(sql`
    with ${todayCte(now)}, ${SESSIONS}, local_end as (
      select (s.last_at at time zone 'UTC') + s.last_offset_min * interval '1 minute' as local_at
      from sessions s
      cross join today t
      where s.last_day between t.day - 29 and t.day
        and s.last_at <= cast(${now.toISOString()} as timestamptz)
    )
    select
      extract(isodow from local_at)::int as weekday,
      extract(hour from local_at)::int as hour,
      count(*)::int as count
    from local_end
    group by 1, 2
    order by 1, 2
  `);
  return result.rows.map((r) => ({ weekday: r.weekday, hour: r.hour, count: r.count }));
}

interface LatestSessionRow extends Record<string, unknown> {
  user_id: string;
  email: string | null;
  ended_at: string;
  ms: string | number;
  answers: number;
  started_lesson: boolean;
  unit: number | null;
}

// The five sessions that ended last (on or before now), newest end first. email is null for
// a guest. answers: the user's `answer` events from the first slice's start to the last
// slice's at, inclusive. unit: the furthest unit the user has a `lesson` event for, all time
// (as current_unit in users.ts).
export async function latestSessions(now: Date): Promise<LatestSession[]> {
  const result = await db.execute<LatestSessionRow>(sql`
    with ${SESSIONS}, latest as (
      select * from sessions
      where last_at <= cast(${now.toISOString()} as timestamptz)
      order by last_at desc, user_id
      limit 5
    )
    select
      l.user_id,
      case when coalesce(u.is_anonymous, false) then null else u.email end as email,
      to_char(l.last_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as ended_at,
      l.ms,
      (select count(*) from event e
        where e.user_id = l.user_id and e.kind = 'answer'
          and e.at between l.first_start and l.last_at)::int as answers,
      exists (select 1 from event e
        where e.user_id = l.user_id and e.kind = 'lesson'
          and e.at between l.first_start and l.last_at) as started_lesson,
      (select max(substring(e.ref from '^u([0-9]{1,4})-')::int) from event e
        where e.user_id = l.user_id and e.kind = 'lesson') as unit
    from latest l
    join "user" u on u.id = l.user_id
    order by l.last_at desc, l.user_id
  `);
  return result.rows.map((r) => ({
    userId: r.user_id,
    email: r.email,
    endedAt: r.ended_at,
    ms: Number(r.ms),
    answers: r.answers,
    startedLesson: r.started_lesson,
    unit: r.unit,
  }));
}
