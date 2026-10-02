// Public by design: the visitor has no session yet. Sets the invite cookie for
// any code of sane length and redirects to / without looking the code up, so
// the response is the same for every code and can't be used to probe for valid
// ones. The code is checked where it's consumed, behind the sign-in rate limits.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE } from "@/server/access";
import { env } from "@/server/env";

// Postgres refuses U+0000 in a text parameter, so such a code would be a 500
// where the cookie is read.
const codeSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !value.includes("\u0000"));

export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  // The site's own origin, never the Host header. Unset only in local dev and
  // CI, where the request's origin is the preview's own.
  const response = NextResponse.redirect(new URL("/", env.BETTER_AUTH_URL ?? request.url));
  const code = codeSchema.safeParse((await ctx.params).code);
  if (code.success) {
    // __Host- needs Secure, Path=/ and no Domain.
    response.cookies.set(INVITE_COOKIE, code.data, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: INVITE_COOKIE_MAX_AGE,
    });
  }
  return response;
}
