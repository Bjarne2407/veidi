// The user.create hooks (plan 07): in invite mode a new user needs a usable
// invite cookie, or an existing session that was already admitted. The before
// hook only checks; the after hook consumes, so a failed user insert never
// burns an invite.
import { APIError, getSessionFromCtx } from "better-auth/api";
import { eq } from "drizzle-orm";

import {
  consumeInvite,
  getSignupMode,
  INVITE_COOKIE,
  inviteCodeSchema,
  isInviteUsable,
} from "@/server/access";
import { db } from "@/server/db/client";
import { user as userTable } from "@/server/db/schema";
import { failureReason } from "@/server/failure-reason";

// Stable error code the client can key on.
export const SIGNUP_CLOSED = "signup_closed";

type HookContext = Parameters<typeof getSessionFromCtx>[0];

// Requests whose before hook admitted the user on the invite cookie (not the
// guest pass). Better Auth hands both hooks the same endpoint context object.
const admittedByCookie = new WeakSet<object>();

function closed(): APIError {
  return new APIError("FORBIDDEN", { message: SIGNUP_CLOSED, code: SIGNUP_CLOSED });
}

// Returns extra fields to store on the new user, or undefined to change nothing.
// Throws when sign-up is closed. Read-only: the invite is consumed in
// consumeCookieInvite once the user row exists.
export async function gateUserCreate(
  ctx: HookContext | null,
): Promise<{ data: { inviteCode: string | null } } | undefined> {
  if ((await getSignupMode(db)) === "public") return undefined;
  // Fail closed: no request means no cookie and no session.
  if (!ctx) throw closed();

  // A guest saving progress was admitted already; their cookie may have expired.
  // Only a guest: a saved account must not mint further accounts without an invite.
  // Relies on the anonymous plugin deleting the guest after linking
  // (disableDeleteAnonymousUser must stay off), so a guest pass works once.
  // Accepted, bounded race: parallel email sign-ins on one guest session, before
  // the plugin deletes the guest, can each create an account. Closing it needs a
  // claim column on user (schema, plan 00).
  const session = await getSessionFromCtx(ctx);
  if (session) {
    const [guest] = await db
      .select({ inviteCode: userTable.inviteCode, isAnonymous: userTable.isAnonymous })
      .from(userTable)
      .where(eq(userTable.id, session.user.id));
    if (guest?.isAnonymous) return { data: { inviteCode: guest.inviteCode } };
  }

  // A value the invite route would not set counts as no cookie.
  const code = inviteCodeSchema.safeParse(ctx.getCookie(INVITE_COOKIE));
  if (!code.success || !(await isInviteUsable(db, code.data))) throw closed();
  admittedByCookie.add(ctx);
  return { data: { inviteCode: code.data } };
}

// The user.create.after hook. Only users admitted on the cookie consume: the
// before hook marks the request, so a guest's copied code is never counted twice.
// A lost race or a failed consume removes the user again (rows cascade); the
// endpoint has not created a session yet, so the thrown error is the response.
export async function consumeCookieInvite(
  created: { id: string; inviteCode?: string | null },
  ctx: HookContext | null,
): Promise<void> {
  if (!ctx || !admittedByCookie.has(ctx) || !created.inviteCode) return;
  let consumed = false;
  try {
    consumed = await consumeInvite(db, created.inviteCode);
  } catch (error) {
    // The reason only: the whole error would quote the invite code.
    console.error(`[invite] consume failed for user ${created.id}, removing the user`, {
      reason: failureReason(error),
    });
  }
  if (!consumed) {
    try {
      await db.delete(userTable).where(eq(userTable.id, created.id));
    } catch (error) {
      console.error(
        `[invite] could not remove user ${created.id} after a failed consume, needs manual cleanup`,
        { reason: failureReason(error) },
      );
    }
    throw closed();
  }
  // Spent for this browser: expire the cookie on the same response. A __Host-
  // cookie only goes with Secure, Path=/ and no Domain.
  ctx.setCookie(INVITE_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
