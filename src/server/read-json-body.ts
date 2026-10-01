// The one reader for request bodies. No handler calls `req.text()` or `req.json()`: those
// take a body of any size. A refused body is a 400 `bad_request` (the contract has no 413).
import { errorResponse } from "@/server/events";

const KIB = 1024;

// A full batch (200 events, each with a 500-character answer in three-byte characters) is
// about 330 KiB. The keepalive flush stays under 64 KiB.
export const MAX_EVENTS_BODY_BYTES = 512 * KIB;

// Reports, settings, admin and auth bodies. The largest valid one is a report whose note and
// context are all six-byte JSON escapes, about 12 KiB.
export const MAX_SMALL_BODY_BYTES = 16 * KIB;

// The body as text, or undefined when it is over `maxBytes`. Content-Length refuses early;
// the running count catches a missing or lying header and stops reading there.
export async function readTextBody(req: Request, maxBytes: number): Promise<string | undefined> {
  // A header that is not a number is NaN here and decides nothing.
  if (Number(req.headers.get("content-length")) > maxBytes) return undefined;
  if (!req.body) return "";

  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  let chunk = await reader.read();
  while (!chunk.done) {
    bytes += chunk.value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    text += decoder.decode(chunk.value, { stream: true });
    chunk = await reader.read();
  }
  return text + decoder.decode();
}

// Postgres refuses U+0000 in text and jsonb, so storing such a string would throw: a 500 for
// what is bad input. As a reviver this sees every key and every string of the parsed value,
// so the escape \u0000 is caught; a raw NUL byte is not JSON and fails the parse by itself.
function refuseNul(key: string, value: unknown): unknown {
  if (key.includes("\u0000") || (typeof value === "string" && value.includes("\u0000"))) {
    throw new SyntaxError("NUL character in a JSON body");
  }
  return value;
}

// The parsed JSON body whatever its content type, or the 400 `bad_request` Response to hand
// straight back.
export async function readJsonBodyOfAnyType(req: Request, maxBytes: number): Promise<unknown> {
  const text = await readTextBody(req, maxBytes);
  if (text === undefined) return errorResponse(400, "bad_request");
  try {
    return JSON.parse(text, refuseNul);
  } catch {
    return errorResponse(400, "bad_request");
  }
}

// The same, and anything but `application/json` (a charset parameter is fine) is refused, so
// a cross-site form post cannot reach a handler.
export async function readJsonBody(req: Request, maxBytes: number): Promise<unknown> {
  const type = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") return errorResponse(400, "bad_request");
  return readJsonBodyOfAnyType(req, maxBytes);
}
