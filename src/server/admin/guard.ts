// Admin guards (A5): an admin needs a sign-in from the last 12 hours.
// Route handlers: `const user = await requireFreshAdmin(req); if (user instanceof Response) return user;`
// The 401 body stays `{ error: "unauthorized" }` (the error contract is strict); the reason is a header.
import { auth } from "@/server/auth";
import { isAdmin, requireAdmin, type SessionUser } from "@/server/auth/guard";

export const ADMIN_SIGN_IN_MAX_AGE_MS = 12 * 60 * 60 * 1000;
export const ADMIN_REASON_HEADER = "X-Admin-Reason";
export const ADMIN_REASON_STALE_SIGN_IN = "stale_sign_in";

export type AdminPageAccess = "ok" | "login" | "not_found";

interface AdminSession {
  user: SessionUser;
  createdAt: Date;
}

function isFresh(createdAt: Date, now: Date): boolean {
  return now.getTime() - createdAt.getTime() <= ADMIN_SIGN_IN_MAX_AGE_MS;
}

async function readSession(headers: Headers): Promise<AdminSession | null> {
  const found = await auth.api.getSession({ headers });
  return found ? { user: found.user, createdAt: new Date(found.session.createdAt) } : null;
}

// Pure decision for server components: no session or a stale admin sign-in goes to the
// log-in screen; a signed-in non-admin gets a 404 so the page does not reveal itself.
export async function adminPageAccess(
  headers: Headers,
  now: Date = new Date(),
): Promise<AdminPageAccess> {
  const found = await readSession(headers);
  if (!found) return "login";
  if (!isAdmin(found.user)) return "not_found";
  return isFresh(found.createdAt, now) ? "ok" : "login";
}

export async function requireFreshAdmin(
  req: Request,
  now: Date = new Date(),
): Promise<SessionUser | Response> {
  const user = await requireAdmin(req);
  if (user instanceof Response) return user;
  const found = await readSession(req.headers);
  if (found && isFresh(found.createdAt, now)) return user;
  return Response.json(
    { error: "unauthorized" },
    {
      status: 401,
      headers: { "Cache-Control": "no-store", [ADMIN_REASON_HEADER]: ADMIN_REASON_STALE_SIGN_IN },
    },
  );
}
