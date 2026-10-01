import { putAccessRequestSchema } from "@/contracts/api";
import { setSignupMode } from "@/server/admin/access";
import { requireFreshAdmin } from "@/server/admin/guard";
import { readJsonBody } from "@/server/admin/read-json-body";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";

export const dynamic = "force-dynamic";

export async function PUT(req: Request): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const body = await readJsonBody(req);
  if (body instanceof Response) return body;
  const parsed = putAccessRequestSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, "bad_request");

  const signupMode = await setSignupMode(parsed.data.signupMode);
  return Response.json({ signupMode }, { headers: { "Cache-Control": "no-store" } });
}
