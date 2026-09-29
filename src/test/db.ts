// Helpers for integration tests (*.int.test.ts).
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";

// Empties every table so each test starts from a known state.
export async function resetDatabase(): Promise<void> {
  await db.execute(
    sql`truncate table "user", session, account, verification, rate_limit, event, user_settings, report, app_settings, invite restart identity cascade`,
  );
}
