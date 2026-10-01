import {
  type GetEventsResponse,
  postEventsRequestSchema,
  type PostEventsResponse,
} from "@/contracts/api";
import { requireSession } from "@/server/auth/guard";
import {
  errorResponse,
  hasFutureEvent,
  hasLongRef,
  insertEvents,
  listEvents,
} from "@/server/events";
import { MAX_EVENTS_BODY_BYTES, readJsonBodyOfAnyType } from "@/server/read-json-body";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;

  const res: GetEventsResponse = { events: await listEvents(user.id) };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request): Promise<Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;

  // A stale tab can hold user A's outbox while the cookie is now user B's.
  // The client names its outbox owner; refuse a missing or different one.
  const claimed = req.headers.get("x-veidi-user");
  if (!claimed) return errorResponse(400, "bad_request");
  if (claimed !== user.id) return errorResponse(409, "conflict");

  // Any content type: the keepalive flush is sent as text/plain. A cross-site form could
  // send that too, but not the x-veidi-user header checked above.
  const body = await readJsonBodyOfAnyType(req, MAX_EVENTS_BODY_BYTES);
  if (body instanceof Response) return body;
  const parsed = postEventsRequestSchema.safeParse(body);
  if (
    !parsed.success ||
    hasLongRef(parsed.data.events) ||
    hasFutureEvent(parsed.data.events, Date.now())
  ) {
    return errorResponse(400, "bad_request");
  }

  const inserted = await insertEvents(user.id, parsed.data.events);
  const res: PostEventsResponse = { inserted };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
