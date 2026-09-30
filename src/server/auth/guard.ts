// Route guards. Callers: `const user = await requireSession(req); if (user instanceof Response) return user;`
// The Response is the 401/403 to return as is.
import type { ErrorResponse } from "@/contracts/api";
import { auth } from "@/server/auth";
import { env } from "@/server/env";

export type SessionUser = typeof auth.$Infer.Session.user;

function deny(status: 401 | 403, body: ErrorResponse): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Same rule as the Better Auth admin plugin: listed id, or "admin" among the roles.
// The only admin check to use (with requireAdmin). Never `user.role === "admin"`:
// users in ADMIN_USER_IDS keep role "user". Plan 16 must go through this.
export function isAdmin(user: Pick<SessionUser, "id" | "role">): boolean {
  if (env.ADMIN_USER_IDS.includes(user.id)) return true;
  return (user.role ?? "").split(",").includes("admin");
}

// Drops the refreshed Set-Cookie when Better Auth rolls the session (updateAge), so the
// browser cookie only rolls when the client calls /api/auth/get-session (getSession/useSession on app load).
export async function requireSession(req: Request): Promise<SessionUser | Response> {
  const session = await auth.api.getSession({ headers: req.headers });
  return session?.user ?? deny(401, { error: "unauthorized" });
}

export async function requireAdmin(req: Request): Promise<SessionUser | Response> {
  const user = await requireSession(req);
  if (user instanceof Response) return user;
  return isAdmin(user) ? user : deny(403, { error: "forbidden" });
}
