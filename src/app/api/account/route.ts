// Delete my account, at once. Deleting the user row cascades to sessions,
// accounts, events, settings and reports. The send counter and a pending
// sign-in code name the email without a foreign key and go in the same
// transaction. Guests may delete too.
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import type { DeleteAccountResponse } from "@/contracts/api";
import { auth } from "@/server/auth";
import { deleteEmailLeftovers } from "@/server/auth/email-leftovers";
import { requireSession } from "@/server/auth/guard";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";

type AuthSameSite = NonNullable<
  Awaited<typeof auth.$context>["authCookies"]["sessionToken"]["attributes"]["sameSite"]
>;

// Better Auth allows "Lax" as well as "lax"; Next only the lowercase form.
const SAME_SITE: Record<AuthSameSite, "lax" | "strict" | "none"> = {
  lax: "lax",
  Lax: "lax",
  strict: "strict",
  Strict: "strict",
  none: "none",
  None: "none",
};

export async function DELETE(req: Request): Promise<Response> {
  const me = await requireSession(req);
  if (me instanceof Response) return me;

  await db.transaction(async (tx) => {
    await tx.delete(user).where(eq(user.id, me.id));
    await deleteEmailLeftovers(tx, [me.email]);
  });

  const res = NextResponse.json({ isDeleted: true } satisfies DeleteAccountResponse, {
    headers: { "Cache-Control": "no-store" },
  });
  // Expire the same cookies as Better Auth's sign-out, so the next request is a
  // first visit. Cookies set on this response win over a session refresh that
  // requireSession may have queued through nextCookies().
  const { authCookies } = await auth.$context;
  for (const cookie of [
    authCookies.sessionToken,
    authCookies.sessionData,
    authCookies.dontRememberToken,
  ]) {
    const { path, domain, secure, httpOnly, sameSite } = cookie.attributes;
    res.cookies.set(cookie.name, "", {
      path,
      domain,
      secure,
      httpOnly,
      sameSite: sameSite && SAME_SITE[sameSite],
      maxAge: 0,
    });
  }
  return res;
}
