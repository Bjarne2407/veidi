// Public by design: the visitor has no session yet. Sets the invite cookie for a
// usable code and redirects to / either way, so the response never reveals
// whether a code exists. The code is never echoed back.
import { type NextRequest, NextResponse } from "next/server";

import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE, isInviteUsable } from "@/server/access";
import { db } from "@/server/db/client";

const MAX_CODE_LENGTH = 64;

export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const response = NextResponse.redirect(new URL("/", request.url));
  if (code.length > 0 && code.length <= MAX_CODE_LENGTH && (await isInviteUsable(db, code))) {
    response.cookies.set(INVITE_COOKIE, code, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: INVITE_COOKIE_MAX_AGE,
    });
  }
  return response;
}
