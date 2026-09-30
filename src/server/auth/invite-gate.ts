// The user.create.before hook (plan 07): in invite mode a new user needs a
// usable invite cookie, or an existing session that was already admitted.
import { APIError, getSessionFromCtx } from "better-auth/api";
import { eq } from "drizzle-orm";

import { consumeInvite, getSignupMode, INVITE_COOKIE } from "@/server/access";
import { db } from "@/server/db/client";
import { user as userTable } from "@/server/db/schema";

// Stable error code the client can key on.
export const SIGNUP_CLOSED = "signup_closed";

type HookContext = Parameters<typeof getSessionFromCtx>[0];

function closed(): APIError {
  return new APIError("FORBIDDEN", { message: SIGNUP_CLOSED, code: SIGNUP_CLOSED });
}

// Returns extra fields to store on the new user, or undefined to change nothing.
// Throws when sign-up is closed. Consuming the invite is its own atomic
// statement: the hook gets no transaction handle from Better Auth.
export async function gateUserCreate(
  ctx: HookContext | null,
): Promise<{ data: { inviteCode: string | null } } | undefined> {
  if ((await getSignupMode(db)) === "public") return undefined;
  // Fail closed: no request means no cookie and no session.
  if (!ctx) throw closed();

  // A guest saving progress was admitted already; their cookie may have expired.
  // Only a guest: a saved account must not mint further accounts without an invite.
  const session = await getSessionFromCtx(ctx);
  if (session) {
    const [guest] = await db
      .select({ inviteCode: userTable.inviteCode, isAnonymous: userTable.isAnonymous })
      .from(userTable)
      .where(eq(userTable.id, session.user.id));
    if (guest?.isAnonymous) return { data: { inviteCode: guest.inviteCode } };
  }

  const code = ctx.getCookie(INVITE_COOKIE);
  if (!code || !(await consumeInvite(db, code))) throw closed();
  return { data: { inviteCode: code } };
}
