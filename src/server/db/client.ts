// Database client. Local dev and CI use node-postgres against Docker; plan 19
// adds the Neon serverless driver for the Worker.
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "@/server/db/schema";
import { env } from "@/server/env";

const pool = new Pool({ connectionString: env.DATABASE_URL });

export const db = drizzle({ client: pool, schema });
