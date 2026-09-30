// Download my data: profile, settings and every event, as one JSON file.
import { eq } from "drizzle-orm";

import { type ExportResponse, SESSION_MINUTES } from "@/contracts/api";
import { requireSession } from "@/server/auth/guard";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";
import { listEvents } from "@/server/events";

export async function GET(req: Request): Promise<Response> {
  const me = await requireSession(req);
  if (me instanceof Response) return me;

  // Not getSettings: that fills in defaults, the export says null when none were saved.
  const [settingsRows, events] = await Promise.all([
    db.select().from(userSettings).where(eq(userSettings.userId, me.id)),
    listEvents(me.id),
  ]);
  const settings = settingsRows[0];
  const now = new Date();
  // Guests carry a generated placeholder email from Better Auth; it is not theirs.
  const isGuest = me.isAnonymous === true;

  const body: ExportResponse = {
    exportedAt: now.toISOString(),
    user: {
      id: me.id,
      email: isGuest ? null : me.email,
      isGuest,
      createdAt: me.createdAt.toISOString(),
    },
    // Placeholders until step 2 of plan 21 fills them from the database.
    invite: null,
    settings: settings
      ? {
          minutes: SESSION_MINUTES.find((m) => m === settings.minutes) ?? null,
          retention: settings.retention,
        }
      : null,
    events,
    reports: [],
    sessions: [],
  };

  return Response.json(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="veidi-export-${now.toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
