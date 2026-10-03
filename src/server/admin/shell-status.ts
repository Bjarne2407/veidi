// What the admin shell shows on every page (plan 45): open report groups, the
// sign-up mode and today's code-mail count. One SQL statement.
import { sql } from "drizzle-orm";

import type { SignupMode } from "@/server/access";
import { budgetAllKey } from "@/server/auth/send-budget";
import { db } from "@/server/db/client";

export interface ShellStatus {
  openReportGroups: number;
  mode: SignupMode;
  mailToday: number;
}

// Open reports count once per item; a report without an item counts as one each.
// A missing or unknown signup_mode row means invite, like getSignupMode.
export async function shellStatus(now: Date): Promise<ShellStatus> {
  const result = await db.execute<{ groups: number; mode: string | null; mail: number }>(sql`
    select
      (select count(distinct item_id) + count(*) filter (where item_id is null)
         from report where resolved_at is null)::int as groups,
      (select value from app_settings where key = 'signup_mode') as mode,
      coalesce((select count from rate_limit where key = ${budgetAllKey(now.getTime())}), 0)::int as mail
  `);
  const row = result.rows[0];
  return {
    openReportGroups: row?.groups ?? 0,
    mode: row?.mode === "public" ? "public" : "invite",
    mailToday: row?.mail ?? 0,
  };
}
