// Admin guards (A5): an admin needs a sign-in from the last 12 hours.
// Route handlers: `const user = await requireFreshAdmin(req, await requireAdmin(req)); if (user instanceof Response) return user;`
// The 401 body stays `{ error: "unauthorized" }` (the error contract is strict); the reason is a header.
import { auth } from "@/server/auth";
import { isAdmin, type SessionUser } from "@/server/auth/guard";

import { ADMIN_REASON_HEADER, ADMIN_REASON_STALE_SIGN_IN } from "./guard-reasons";

export const ADMIN_SIGN_IN_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export type AdminPageAccess = "ok" | "login" | "not_found";

interface AdminSession {
  user: SessionUser;
  createdAt: Date;
}

// A sign-in dated in the future (beyond a minute of clock skew) is not fresh.
const CLOCK_SKEW_MS = 60 * 1000;

function isFresh(createdAt: Date, now: Date): boolean {
  const age = now.getTime() - createdAt.getTime();
  return age >= -CLOCK_SKEW_MS && age <= ADMIN_SIGN_IN_MAX_AGE_MS;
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

// Route handlers pass the result of requireAdmin(req), so every handler names the
// guard the lint rule looks for: `requireFreshAdmin(req, await requireAdmin(req))`.
export async function requireFreshAdmin(
  req: Request,
  admin: SessionUser | Response,
  now: Date = new Date(),
): Promise<SessionUser | Response> {
  if (admin instanceof Response) return admin;
  const found = await readSession(req.headers);
  if (found && isFresh(found.createdAt, now)) return admin;
  return Response.json(
    { error: "unauthorized" },
    {
      status: 401,
      headers: { "Cache-Control": "no-store", [ADMIN_REASON_HEADER]: ADMIN_REASON_STALE_SIGN_IN },
    },
  );
}
