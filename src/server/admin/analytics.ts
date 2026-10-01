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

// The one "today" of the whole analytics page, as a CTE named `today` with a single
// column `day`: `now` read at the offset_min of the most recent event in the whole log
// (offset 0 for an empty log), minus the 4 am rollover. Put it first in a `with` list
// and cross join `today` where a query needs the day.
export const todayCte = (now: Date) => sql`today as (
    select ((cast(${now.toISOString()} as timestamptz) at time zone 'UTC')
      + coalesce((select offset_min from event order by at desc, id desc limit 1), 0)
        * interval '1 minute'
      - interval '4 hours')::date as day
  )`;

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
