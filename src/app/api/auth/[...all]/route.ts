import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth";
import { errorResponse } from "@/server/events";
import { MAX_SMALL_BODY_BYTES, readTextBody } from "@/server/read-json-body";

export const dynamic = "force-dynamic";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

// Better Auth reads the whole body itself, whatever its size. So the body is read here, up
// to the cap, and handed on as text with the same method, URL and headers.
export async function POST(req: Request): Promise<Response> {
  if (!req.body) return handlers.POST(req);
  const body = await readTextBody(req, MAX_SMALL_BODY_BYTES);
  if (body === undefined) return errorResponse(400, "bad_request");
  const { method, headers, signal } = req;
  return handlers.POST(new Request(req.url, { method, headers, body, signal }));
}
