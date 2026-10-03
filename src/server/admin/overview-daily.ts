// Admin overview, daily activity (plan 45). One SQL statement per function.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

import { EVENT_DAY, todayCte } from "./analytics";

export interface DailyOverview {
  day: string;
  people: number;
  right: number;
  wrong: number;
  minutes: number;
}

interface DailyOverviewRow extends Record<string, unknown> {
  day: string;
  people: number;
  right: number;
  wrong: number;
  minutes: number;
}

// The 30 app days ending on today (the analytics `today`), oldest first, zero-filled.
// people: distinct users with any event that day. right: `answer` events whose
// data.result is ok or almost. wrong: result wrong. minutes: the day's `time` events'
// data.ms summed, divided by 60000 and rounded to whole minutes in SQL (round half up).
// Each slice counts at most one hour: ms is written by the learner and the contract does not
// bound it, so one huge value must not overflow the sum.
// `day` is formatted in SQL so it never passes through a JS Date.
export async function dailyOverview(now: Date): Promise<DailyOverview[]> {
  const result = await db.execute<DailyOverviewRow>(sql`
    with ${todayCte(now)}, per_day as (
      select
        ${EVENT_DAY} as day,
        count(distinct user_id)::int as people,
        (count(*) filter (where kind = 'answer' and data->>'result' in ('ok', 'almost')))::int
          as right_count,
        (count(*) filter (where kind = 'answer' and data->>'result' = 'wrong'))::int
          as wrong_count,
        coalesce(sum(least((data->>'ms')::numeric, 3600000)) filter (where kind = 'time'), 0) as ms
      from event
      group by 1
    )
    select
      to_char(s.day, 'YYYY-MM-DD') as day,
      coalesce(p.people, 0)::int as people,
      coalesce(p.right_count, 0)::int as "right",
      coalesce(p.wrong_count, 0)::int as wrong,
      round(coalesce(p.ms, 0) / 60000)::int as minutes
    from today t
    cross join generate_series(t.day - 29, t.day, interval '1 day') as s(day)
    left join per_day p on p.day = s.day::date
    order by s.day
  `);
  return result.rows.map((r) => ({
    day: r.day,
    people: r.people,
    right: r.right,
    wrong: r.wrong,
    minutes: r.minutes,
  }));
}
