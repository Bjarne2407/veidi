// The Better Auth instance. Plugins: anonymous, emailOTP. Admin comes in a
// later step of plan 03.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { anonymous, emailOTP } from "better-auth/plugins";

import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";

import { OTP_ALLOWED_ATTEMPTS, OTP_LENGTH, OTP_TTL_SECONDS, otpEmail } from "./otp-email";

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
  plugins: [
    anonymous(),
    emailOTP({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_TTL_SECONDS,
      allowedAttempts: OTP_ALLOWED_ATTEMPTS,
      // Awaited: Workers can drop a promise nobody waits for.
      async sendVerificationOTP({ email, otp }) {
        await sendMail({ to: email, ...otpEmail(otp) });
      },
    }),
  ],
  advanced: {
    useSecureCookies: true,
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: true },
  },
});
