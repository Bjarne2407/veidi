import { postReportRequestSchema, type PostReportResponse } from "@/contracts/api";
import { requireSession } from "@/server/auth/guard";
import { errorResponse } from "@/server/events";
import { MAX_SMALL_BODY_BYTES, readJsonBody } from "@/server/read-json-body";
import { insertReport, isOverReportLimit, sendReportMail } from "@/server/reports";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;

  // JSON only: a cross-site form can post text/plain or form data, never application/json.
  const body = await readJsonBody(req, MAX_SMALL_BODY_BYTES);
  if (body instanceof Response) return body;
  const parsed = postReportRequestSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, "bad_request");

  if (await isOverReportLimit(user.id, new Date())) return errorResponse(429, "rate_limited");

  const id = await insertReport(user.id, parsed.data);
  // The report is stored; a mail failure must not make the user retry.
  try {
    await sendReportMail(id);
  } catch (error) {
    console.error(`[reports] mail for report ${id} failed`, error);
  }
  const res: PostReportResponse = { id };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
