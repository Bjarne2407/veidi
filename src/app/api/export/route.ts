// Download my data: profile, invite, settings, every event, reports and sessions, as one JSON file.
// Not exported: abuse counters (pseudonymized, deleted within two days) and Cloudflare's logs.
import { asc, eq } from "drizzle-orm";

import { type ExportResponse, reportCategorySchema, SESSION_MINUTES } from "@/contracts/api";
import { requireSession } from "@/server/auth/guard";
import { db } from "@/server/db/client";
import { invite, report, session, user, userSettings } from "@/server/db/schema";
import { listEvents } from "@/server/events";

async function inviteOf(userId: string): Promise<ExportResponse["invite"]> {
  const [row] = await db
    .select({ code: invite.code, label: invite.label })
    .from(user)
    .innerJoin(invite, eq(invite.code, user.inviteCode))
    .where(eq(user.id, userId));
  return row ?? null;
}

async function reportsOf(userId: string): Promise<ExportResponse["reports"]> {
  const rows = await db
    .select({
      id: report.id,
      itemId: report.itemId,
      category: report.category,
      note: report.note,
      context: report.context,
      createdAt: report.createdAt,
      resolvedAt: report.resolvedAt,
    })
    .from(report)
    .where(eq(report.userId, userId))
    .orderBy(asc(report.createdAt), asc(report.id));
  return rows.map((r) => ({
    ...r,
    // The column's check constraint holds the same five values as the contract enum.
    category: reportCategorySchema.parse(r.category),
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
  }));
}

// Only what the export shows: never the token, IP or user agent.
async function sessionsOf(userId: string): Promise<ExportResponse["sessions"]> {
  const rows = await db
    .select({
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      expiresAt: session.expiresAt,
    })
    .from(session)
    .where(eq(session.userId, userId))
    .orderBy(asc(session.createdAt), asc(session.id));
  return rows.map((s) => ({
    createdAt: s.createdAt.toISOString(),
    lastUsedAt: s.updatedAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  }));
}

export async function GET(req: Request): Promise<Response> {
  const me = await requireSession(req);
  if (me instanceof Response) return me;

  // Not getSettings: that fills in defaults, the export says null when none were saved.
  const [settingsRows, events, inviteRow, reports, sessions] = await Promise.all([
    db.select().from(userSettings).where(eq(userSettings.userId, me.id)),
    listEvents(me.id),
    inviteOf(me.id),
    reportsOf(me.id),
    sessionsOf(me.id),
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
    invite: inviteRow,
    settings: settings
      ? {
          minutes: SESSION_MINUTES.find((m) => m === settings.minutes) ?? null,
          retention: settings.retention,
        }
      : null,
    events,
    reports,
    sessions,
  };

  return Response.json(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="veidi-export-${now.toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
