import { z } from "zod";

import { patchReportRequestSchema } from "@/contracts/api";
import { requireFreshAdmin } from "@/server/admin/guard";
import { setReportResolved } from "@/server/admin/reports";
import { requireAdmin } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";
import { MAX_SMALL_BODY_BYTES, readJsonBody } from "@/server/read-json-body";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await requireFreshAdmin(req, await requireAdmin(req));
  if (user instanceof Response) return user;

  const raw = await readJsonBody(req, MAX_SMALL_BODY_BYTES);
  if (raw instanceof Response) return raw;
  const body = patchReportRequestSchema.safeParse(raw);
  if (!body.success) return errorResponse(400, "bad_request");

  // A malformed id would make Postgres throw, so it is a 404 here.
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return errorResponse(404, "not_found");

  const updated = await setReportResolved(id.data, body.data.isResolved);
  if (!updated) return errorResponse(404, "not_found");
  return Response.json(updated, { headers: { "Cache-Control": "no-store" } });
}
