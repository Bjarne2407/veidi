// The Better Auth instance. Plugins (emailOTP, admin) come in later steps
// of plan 03.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { anonymous } from "better-auth/plugins";

import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";

const DAY_SECONDS = 60 * 60 * 24;

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  session: {
    expiresIn: 90 * DAY_SECONDS,
    // Rolling: a session used at least once a day is pushed out again.
    updateAge: DAY_SECONDS,
  },
  plugins: [anonymous()],
  advanced: {
    useSecureCookies: true,
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: true },
  },
});
