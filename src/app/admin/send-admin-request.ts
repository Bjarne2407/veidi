// Client helper for the admin leaves: call an /api/admin route and handle a stale sign-in.
// Returns the response, or null when the browser is being sent to log in again or the
// request never got an answer (offline). Both of those and any other non-ok status are logged.
import { ADMIN_REASON_HEADER, ADMIN_REASON_STALE_SIGN_IN } from "@/server/admin/guard-reasons";

export async function sendAdminRequest(
  router: { push: (href: string) => void },
  url: string,
  method: "PUT" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<Response | null> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (error) {
    console.error(`admin request ${method} ${url} failed: no response`, error);
    return null;
  }
  if (res.status === 401 && res.headers.get(ADMIN_REASON_HEADER) === ADMIN_REASON_STALE_SIGN_IN) {
    router.push("/save?mode=login");
    return null;
  }
  if (!res.ok) console.error(`admin request ${method} ${url} failed: status ${res.status}`);
  return res;
}
