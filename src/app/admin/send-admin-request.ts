// Client helper for the admin leaves: call an /api/admin route and handle a stale sign-in.
// Returns the response, or null when the browser is being sent to log in again.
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
  const res = await fetch(url, init);
  if (res.status === 401 && res.headers.get(ADMIN_REASON_HEADER) === ADMIN_REASON_STALE_SIGN_IN) {
    router.push("/save?mode=login");
    return null;
  }
  return res;
}
