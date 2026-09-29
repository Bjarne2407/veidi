// Vitest global setup for integration tests: bring the worktree's database
// up to the latest migration once per run.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

import { env } from "@/server/env";

export async function setup(): Promise<void> {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}
