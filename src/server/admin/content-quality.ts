// Admin content quality (plan 17). One SQL statement per function. `ref` is client-supplied
// text: it is only ever read as data here, never interpolated into SQL.
import { sql } from "drizzle-orm";

import { type ReportCategory, reportCategorySchema } from "@/contracts/api";
import { type AnswerMode, answerModeSchema } from "@/contracts/events";
import { db } from "@/server/db/client";

import { EVENT_DAY, todayCte } from "./analytics";

export const MIN_ATTEMPTS = 5;
export const ERROR_RATE_LIMIT = 20;

export type ErrorRange = "30d" | "all";

export interface PhraseErrorRate {
  itemId: string;
  attempts: number;
  wrong: number;
  openReports: number;
}

interface PhraseRow extends Record<string, unknown> {
  item_id: string;
  attempts: number;
  wrong: number;
  open_reports: number;
}

// The app day a `report` row was created on: created_at (stored as UTC) read at the offset of
// `today` (a report row has no offset_min), minus the 4 am rollover. Same reading as
// USER_CREATED_DAY in analytics.ts. Use it with the `today` CTE joined as `t` and the report
// table aliased as `r`.
const REPORT_CREATED_DAY = sql`((r.created_at at time zone 'UTC')
  + t.offset_min * interval '1 minute' - interval '4 hours')::date`;

// Per item id over `answer` events: attempts = all answers (ok, almost and wrong; a typo
// counts as right), wrong = answers whose result is 'wrong'. Only items with at least
// MIN_ATTEMPTS attempts and one wrong answer. Worst error rate first, then more attempts,
// then item id; at most ERROR_RATE_LIMIT rows. `range` "30d" (the default) counts only
// answers of the 30 app days ending on today (the analytics `today`), and MIN_ATTEMPTS is
// counted inside those days; "all" counts every answer. openReports = the item's reports
// with resolved_at null, whenever they were made.
export async function phraseErrorRates(
  now: Date,
  range: ErrorRange = "30d",
): Promise<PhraseErrorRate[]> {
  const inRange = range === "all" ? sql`true` : sql`answer_day between t.day - 29 and t.day`;
  const result = await db.execute<PhraseRow>(sql`
    with ${todayCte(now)}, answered as (
      select ref, data, ${EVENT_DAY} as answer_day
      from event
      where kind = 'answer'
    )
    select
      ref as item_id,
      count(*)::int as attempts,
      (count(*) filter (where data->>'result' = 'wrong'))::int as wrong,
      (select count(*) from report rp where rp.item_id = answered.ref and rp.resolved_at is null)::int
        as open_reports
    from answered
    cross join today t
    where ${inRange}
    group by ref
    having count(*) >= ${MIN_ATTEMPTS}
      and count(*) filter (where data->>'result' = 'wrong') >= 1
    order by
      (count(*) filter (where data->>'result' = 'wrong'))::float / count(*) desc,
      count(*) desc,
      ref
    limit ${ERROR_RATE_LIMIT}
  `);
  return result.rows.map((r) => ({
    itemId: r.item_id,
    attempts: r.attempts,
    wrong: r.wrong,
    openReports: r.open_reports,
  }));
}

export interface ModeErrorRate {
  mode: AnswerMode;
  answers: number;
  wrong: number;
  // wrong / answers, null for a mode without answers.
  wrongShare: number | null;
}

interface ModeRow extends Record<string, unknown> {
  mode: string;
  answers: number;
  wrong: number;
}

// Per answer mode over `answer` events of the 30 app days ending on today: answers and wrong
// ones (almost counts as right). One row per mode, always all four, in the order of
// answerModeSchema (tiles, produce, cloze, dictate); a mode without answers is 0, 0, null.
export async function modeErrorRates(now: Date): Promise<ModeErrorRate[]> {
  const result = await db.execute<ModeRow>(sql`
    with ${todayCte(now)}, answered as (
      select data, ${EVENT_DAY} as answer_day
      from event
      where kind = 'answer'
    )
    select
      data->>'mode' as mode,
      count(*)::int as answers,
      (count(*) filter (where data->>'result' = 'wrong'))::int as wrong
    from answered
    cross join today t
    where answer_day between t.day - 29 and t.day
    group by data->>'mode'
  `);
  const byMode = new Map(result.rows.map((r) => [r.mode, r]));
  return answerModeSchema.options.map((mode) => {
    const row = byMode.get(mode);
    const answers = row?.answers ?? 0;
    const wrong = row?.wrong ?? 0;
    return { mode, answers, wrong, wrongShare: answers === 0 ? null : wrong / answers };
  });
}

export interface CategoryReports {
  category: ReportCategory;
  reports: number;
}

interface CategoryRow extends Record<string, unknown> {
  category: string;
  reports: number;
}

// Per report category: reports (open and resolved) created in the 30 app days ending on today,
// by created_at read at today's offset. One row per category, always all five, in the order
// of reportCategorySchema; a category without reports is 0.
export async function reportsByCategory(now: Date): Promise<CategoryReports[]> {
  const result = await db.execute<CategoryRow>(sql`
    with ${todayCte(now)}
    select r.category, count(*)::int as reports
    from report r
    cross join today t
    where ${REPORT_CREATED_DAY} between t.day - 29 and t.day
    group by r.category
  `);
  const byCategory = new Map(result.rows.map((r) => [r.category, r.reports]));
  return reportCategorySchema.options.map((category) => ({
    category,
    reports: byCategory.get(category) ?? 0,
  }));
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
