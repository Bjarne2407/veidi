// Public by design: the visitor has no session yet. Sets the invite cookie for
// any code of sane length and redirects to / without looking the code up, so
// the response is the same for every code and can't be used to probe for valid
// ones. The code is checked where it's consumed, behind the sign-in rate limits.
import { type NextRequest, NextResponse } from "next/server";

import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE } from "@/server/access";

const MAX_CODE_LENGTH = 64;

export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const response = NextResponse.redirect(new URL("/", request.url));
  if (code.length > 0 && code.length <= MAX_CODE_LENGTH) {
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
