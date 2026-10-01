import { revokeInvite } from "@/server/admin/access";
import { requireFreshAdmin } from "@/server/admin/guard";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const { code } = await ctx.params;
  const revoked = await revokeInvite(code);
  if (!revoked) return errorResponse(404, "not_found");
  return Response.json(revoked, { headers: { "Cache-Control": "no-store" } });
}
