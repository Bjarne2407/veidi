import { asc, eq } from "drizzle-orm";

import type { ErrorCode, PostEventsRequest } from "@/contracts/api";
import type { ProgressEvent } from "@/contracts/events";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";

const MAX_FUTURE_MS = 5 * 60 * 1000;

// The one error body helper (D7). Handlers return it for every non-2xx answer.
export function errorResponse(status: 400 | 401 | 403 | 404 | 409 | 429 | 500, code: ErrorCode) {
  return Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });
}

// True when any event claims to have happened more than 5 minutes after `now`.
export function hasFutureEvent(events: PostEventsRequest["events"], now: number): boolean {
  return events.some((e) => e.at > now + MAX_FUTURE_MS);
}

// One statement. Ids already stored are skipped; returns how many rows were new.
// userId comes from the session, offsetMin is stored as the client sent it (A15).
export async function insertEvents(
  userId: string,
  events: PostEventsRequest["events"],
): Promise<number> {
  const rows = await db
    .insert(event)
    .values(
      events.map((e) => ({
        id: e.id,
        userId,
        at: new Date(e.at),
        offsetMin: e.offsetMin,
        kind: e.kind,
        ref: e.ref,
        data: e.data,
      })),
    )
    .onConflictDoNothing({ target: event.id })
    .returning({ id: event.id });
  return rows.length;
}

// The caller's whole log in replay order. One select; rows were validated on
// insert, so they are mapped back to the contract shape without a Zod parse.
export async function listEvents(userId: string): Promise<ProgressEvent[]> {
  const rows = await db
    .select()
    .from(event)
    .where(eq(event.userId, userId))
    .orderBy(asc(event.at), asc(event.id));
  return rows.map(
    (row) =>
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- kind and data are typed per column, not as a union; the server validated the pair on insert and a per-row parse costs Workers CPU
      ({
        id: row.id,
        at: row.at.getTime(),
        offsetMin: row.offsetMin,
        kind: row.kind,
        ref: row.ref,
        data: row.data,
      }) as ProgressEvent,
  );
}
