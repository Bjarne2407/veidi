import { eq, sql } from "drizzle-orm";

import {
  DEFAULT_RETENTION,
  DEFAULT_SESSION_MINUTES,
  type Settings,
  settingsSchema,
} from "@/contracts/api";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";

// retention is a Postgres `real` (float4): 0.9 reads back as 0.8999999761581421.
// Four decimals is well inside what float4 holds (about 7 digits) and keeps every
// value the schema allows (0.7 to 0.97) exact and in range on a round trip.
function roundRetention(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

// No row means defaults. A read never writes.
export async function getSettings(userId: string): Promise<Settings> {
  const [row] = await db
    .select({ minutes: userSettings.minutes, retention: userSettings.retention })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  if (!row) return { minutes: DEFAULT_SESSION_MINUTES, retention: DEFAULT_RETENTION };
  // Parsing narrows the smallint to 5 | 10 | 15 | null without a cast.
  return settingsSchema.parse({ minutes: row.minutes, retention: roundRetention(row.retention) });
}

// One upsert statement. $onUpdate does not run for onConflictDoUpdate, so
// updatedAt is set explicitly, with the database clock like the insert default.
export async function putSettings(userId: string, settings: Settings): Promise<Settings> {
  await db
    .insert(userSettings)
    .values({ userId, minutes: settings.minutes, retention: settings.retention })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { minutes: settings.minutes, retention: settings.retention, updatedAt: sql`now()` },
    });
  return settings;
}
