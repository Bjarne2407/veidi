import { settingsSchema } from "@/contracts/api";
import { requireSession } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";
import { MAX_SMALL_BODY_BYTES, readJsonBody } from "@/server/read-json-body";
import { getSettings, putSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;

  return Response.json(await getSettings(user.id), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request): Promise<Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;

  // JSON only: a cross-site form can post text/plain or form data, never application/json.
  const body = await readJsonBody(req, MAX_SMALL_BODY_BYTES);
  if (body instanceof Response) return body;
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, "bad_request");

  return Response.json(await putSettings(user.id, parsed.data), {
    headers: { "Cache-Control": "no-store" },
  });
}
