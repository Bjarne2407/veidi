// Admin overview, people and newest invites (plan 45). One SQL statement per function.
import { desc, isNull, sql } from "drizzle-orm";

import { db } from "@/server/db/client";
import { invite } from "@/server/db/schema";

import { todayCte, USER_CREATED_DAY } from "./analytics";

export interface PeopleOverview {
  total: number;
  joinedThisWeek: number;
  // Users created on or before each of the last 14 app days, oldest first.
  running: number[];
}

interface PeopleRow extends Record<string, unknown> {
  total: number;
  joined_this_week: number;
  running: number[];
}

// total: every `user` row. joinedThisWeek: created on today or the 6 days before (see
// USER_CREATED_DAY for the creation day). running: 14 numbers, each the count of users
// created on or before that day.
export async function peopleOverview(now: Date): Promise<PeopleOverview> {
  const result = await db.execute<PeopleRow>(sql`
    with ${todayCte(now)}, made as (
      select ${USER_CREATED_DAY} as day
      from "user" u
      cross join today t
    )
    select
      (select count(*) from made)::int as total,
      (select count(*) from made, today t where made.day between t.day - 6 and t.day)::int
        as joined_this_week,
      array(
        select (select count(*) from made where made.day <= s.day::date)::int
        from today t, generate_series(t.day - 13, t.day, interval '1 day') as s(day)
        order by s.day
      ) as running
  `);
  const row = result.rows[0];
  return {
    total: row?.total ?? 0,
    joinedThisWeek: row?.joined_this_week ?? 0,
    running: row?.running ?? [],
  };
}

export interface NewestInvite {
  id: string;
  label: string;
  uses: number;
  maxUses: number;
}

// The four newest invites that are not revoked, newest first (ties by code). `id` is the
// invite code, the key the rest of the admin uses.
export async function newestInvites(): Promise<NewestInvite[]> {
  const rows = await db
    .select({ id: invite.code, label: invite.label, uses: invite.uses, maxUses: invite.maxUses })
    .from(invite)
    .where(isNull(invite.revokedAt))
    .orderBy(desc(invite.createdAt), invite.code)
    .limit(4);
  return rows;
}
