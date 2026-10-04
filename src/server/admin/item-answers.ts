// Admin answer stats per item (plan 46). One SQL statement. `ref` is client-supplied
// text: it is only ever read as data here, never interpolated into SQL.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

export interface ItemAnswerStats {
  attempts: number;
  wrong: number;
}

interface AnswerRow extends Record<string, unknown> {
  item_id: string;
  attempts: number;
  wrong: number;
}

// All time, per item id over `answer` events: attempts = all answers (ok, almost and
// wrong), wrong = answers whose result is 'wrong' (an almost is not wrong, as in
// phraseErrorRates). An id with no answers is not in the map. An empty list runs no query.
export async function itemAnswerStats(itemIds: string[]): Promise<Map<string, ItemAnswerStats>> {
  if (itemIds.length === 0) return new Map();
  const result = await db.execute<AnswerRow>(sql`
    select
      ref as item_id,
      count(*)::int as attempts,
      (count(*) filter (where data->>'result' = 'wrong'))::int as wrong
    from event
    where kind = 'answer' and ref in (${sql.join(
      itemIds.map((id) => sql`${id}`),
      sql`, `,
    )})
    group by ref
  `);
  return new Map(
    result.rows.map((r) => [r.item_id, { attempts: r.attempts, wrong: r.wrong }] as const),
  );
}
