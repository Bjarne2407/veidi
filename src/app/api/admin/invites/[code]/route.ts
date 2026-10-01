import { revokeInvite } from "@/server/admin/access";
import { requireFreshAdmin } from "@/server/admin/guard";
import { pathKeySchema } from "@/server/admin/path-param";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const code = pathKeySchema.safeParse((await ctx.params).code);
  if (!code.success) return errorResponse(404, "not_found");

  const revoked = await revokeInvite(code.data);
  if (!revoked) return errorResponse(404, "not_found");
  return Response.json(revoked, { headers: { "Cache-Control": "no-store" } });
}
