// Which code requests are mailed (L0). While sign-up is invite-only a code goes
// only where the sign-in can succeed: to an address with a saved account, to a
// request with a usable invite cookie, or to an admitted guest, the same three
// that gateUserCreate lets through. Any other request gets the "sent" answer
// from the hook in index.ts, and nothing is mailed or stored for it.
import { getSessionFromCtx } from "better-auth/api";
import { and, eq, sql } from "drizzle-orm";

import { getSignupMode, INVITE_COOKIE, inviteCodeSchema, isInviteUsable } from "@/server/access";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

type HookContext = Parameters<typeof getSessionFromCtx>[0];

// Whether a saved account has this address. A guest's row does not count.
async function hasAccount(email: string): Promise<boolean> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, email), sql`${user.isAnonymous} is not true`))
    .limit(1);
  return rows.length > 0;
}

// Whether the request comes from a guest, as gateUserCreate reads it. Only a
// guest: a saved account must not get codes for further addresses.
async function hasGuestSession(ctx: HookContext): Promise<boolean> {
  // Read-only, on a copy with headers of its own: the session endpoint may
  // refresh a session or expire a stale cookie, and a Set-Cookie on the answer
  // would tell it apart from a mailed one.
  const session = await getSessionFromCtx(
    { ...ctx, responseHeaders: new Headers() },
    { disableRefresh: true },
  );
  if (!session) return false;
  const [row] = await db
    .select({ isAnonymous: user.isAnonymous })
    .from(user)
    .where(eq(user.id, session.user.id));
  return row?.isAnonymous === true;
}

// Decides for a code request for `email` (lowercased, as Better Auth looks it
// up). Null when it must not be mailed, otherwise whether the address is new,
// which the day's budget counts apart. In public mode every request is mailed.
export async function admitCodeSend(
  ctx: HookContext,
  email: string,
): Promise<{ isNew: boolean } | null> {
  if (await hasAccount(email)) return { isNew: false };
  if ((await getSignupMode(db)) === "public") return { isNew: true };
  if (await hasGuestSession(ctx)) return { isNew: true };
  // A value the invite route would not set counts as no cookie.
  const code = inviteCodeSchema.safeParse(ctx.getCookie(INVITE_COOKIE));
  return code.success && (await isInviteUsable(db, code.data)) ? { isNew: true } : null;
}
