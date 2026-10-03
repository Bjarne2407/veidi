// Admin content quality (plan 17). One SQL statement per function. `ref` is client-supplied
// text: it is only ever read as data here, never interpolated into SQL.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

import { EVENT_DAY, todayCte } from "./analytics";

export const MIN_ATTEMPTS = 5;
export const ERROR_RATE_LIMIT = 20;

export interface PhraseErrorRate {
  itemId: string;
  attempts: number;
  wrong: number;
}

interface PhraseRow extends Record<string, unknown> {
  item_id: string;
  attempts: number;
  wrong: number;
}

// Per item id over `answer` events: attempts = all answers (ok, almost and wrong; a typo
// counts as right), wrong = answers whose result is 'wrong'. Only items with at least
// MIN_ATTEMPTS attempts and one wrong answer. Worst error rate first, then more attempts,
// then item id; at most ERROR_RATE_LIMIT rows. Only answers of the 30 app days ending on
// today (the analytics `today`) count, and MIN_ATTEMPTS is counted inside those days.
export async function phraseErrorRates(now: Date): Promise<PhraseErrorRate[]> {
  const result = await db.execute<PhraseRow>(sql`
    with ${todayCte(now)}, answered as (
      select ref, data, ${EVENT_DAY} as answer_day
      from event
      where kind = 'answer'
    )
    select
      ref as item_id,
      count(*)::int as attempts,
      (count(*) filter (where data->>'result' = 'wrong'))::int as wrong
    from answered
    cross join today t
    where answer_day between t.day - 29 and t.day
    group by ref
    having count(*) >= ${MIN_ATTEMPTS}
      and count(*) filter (where data->>'result' = 'wrong') >= 1
    order by
      (count(*) filter (where data->>'result' = 'wrong'))::float / count(*) desc,
      count(*) desc,
      ref
    limit ${ERROR_RATE_LIMIT}
  `);
  return result.rows.map((r) => ({ itemId: r.item_id, attempts: r.attempts, wrong: r.wrong }));
}

export interface LessonStarts {
  lessonId: string;
  users: number;
}

interface LessonRow extends Record<string, unknown> {
  lesson_id: string;
  users: number;
}

// Per lesson id over `lesson` events (logged when a lesson is introduced): distinct users.
export async function lessonStarts(): Promise<LessonStarts[]> {
  const result = await db.execute<LessonRow>(sql`
    select ref as lesson_id, count(distinct user_id)::int as users
    from event
    where kind = 'lesson'
    group by ref
    order by ref
  `);
  return result.rows.map((r) => ({ lessonId: r.lesson_id, users: r.users }));
}
