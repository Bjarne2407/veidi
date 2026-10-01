import { type DeleteAccountResponse, patchUserRequestSchema } from "@/contracts/api";
import { requireFreshAdmin } from "@/server/admin/guard";
import { pathKeySchema } from "@/server/admin/path-param";
import { deleteUser, setUserBanned } from "@/server/admin/users";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";
import { MAX_SMALL_BODY_BYTES, readJsonBody } from "@/server/read-json-body";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, ctx: Context): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const raw = await readJsonBody(req, MAX_SMALL_BODY_BYTES);
  if (raw instanceof Response) return raw;
  const body = patchUserRequestSchema.safeParse(raw);
  if (!body.success) return errorResponse(400, "bad_request");

  const id = pathKeySchema.safeParse((await ctx.params).id);
  if (!id.success) return errorResponse(404, "not_found");
  // The operator cannot ban himself out.
  if (id.data === user.id) return errorResponse(409, "conflict");

  const updated = await setUserBanned(id.data, body.data.isBanned, body.data.reason);
  if (!updated) return errorResponse(404, "not_found");
  return Response.json(updated, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request, ctx: Context): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const id = pathKeySchema.safeParse((await ctx.params).id);
  if (!id.success) return errorResponse(404, "not_found");
  if (id.data === user.id) return errorResponse(409, "conflict");

  if (!(await deleteUser(id.data))) return errorResponse(404, "not_found");
  return Response.json({ isDeleted: true } satisfies DeleteAccountResponse, {
    headers: { "Cache-Control": "no-store" },
  });
}
