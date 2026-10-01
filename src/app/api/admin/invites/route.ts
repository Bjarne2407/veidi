import { postInviteRequestSchema } from "@/contracts/api";
import { createInvite } from "@/server/admin/access";
import { requireFreshAdmin } from "@/server/admin/guard";
import { readJsonBody } from "@/server/admin/read-json-body";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const body = await readJsonBody(req);
  if (body instanceof Response) return body;
  const parsed = postInviteRequestSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, "bad_request");

  const created = await createInvite(parsed.data.label, parsed.data.maxUses);
  return Response.json(created, { headers: { "Cache-Control": "no-store" } });
}
