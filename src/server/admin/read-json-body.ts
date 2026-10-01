// Reads the JSON body of an admin request. Anything but `application/json` (a charset
// parameter is fine) is refused, so a cross-site form post cannot reach a handler.
// Returns the parsed body, or the 400 `bad_request` Response to hand straight back.
import { errorResponse } from "@/server/events";

export async function readJsonBody(req: Request): Promise<unknown> {
  const type = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") return errorResponse(400, "bad_request");
  try {
    return JSON.parse(await req.text());
  } catch {
    return errorResponse(400, "bad_request");
  }
}
