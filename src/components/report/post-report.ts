import {
  type PostReportRequest,
  type PostReportResponse,
  postReportResponseSchema,
} from "@/contracts/api";

// Throws on a network error, a non-2xx answer or a body that isn't { id }.
export async function postReport(body: PostReportRequest): Promise<PostReportResponse> {
  const response = await fetch("/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Report rejected: HTTP ${response.status}`);
  return postReportResponseSchema.parse(await response.json());
}
