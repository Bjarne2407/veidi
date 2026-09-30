// The Better Auth instance. Plugins: anonymous, emailOTP, admin. The admin
// plugin grants admin rights at check time to users whose id is in
// ADMIN_USER_IDS; it does not write role "admin" to their row.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, anonymous, emailOTP } from "better-auth/plugins";
import * as z from "zod";

import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";

import { OTP_ALLOWED_ATTEMPTS, OTP_LENGTH, OTP_TTL_SECONDS, otpEmail } from "./otp-email";
import {
  CLOSED_OTP_PATHS,
  consumeEmailSend,
  SEND_OTP_MAX,
  SEND_OTP_PATH,
  SEND_OTP_WINDOW_SECONDS,
} from "./rate-limit";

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
  rateLimit: {
    // On by default only in production; the DB store because Workers share no memory.
    enabled: true,
    storage: "database",
    customRules: { [SEND_OTP_PATH]: { window: SEND_OTP_WINDOW_SECONDS, max: SEND_OTP_MAX } },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (CLOSED_OTP_PATHS.includes(ctx.path)) throw new APIError("NOT_FOUND");
      if (ctx.path !== SEND_OTP_PATH) return;
      // No valid email: the endpoint's own validation rejects it, uncounted.
      const parsed = z.object({ email: z.email() }).safeParse(ctx.body);
      if (!parsed.success) return;
      if (!(await consumeEmailSend(parsed.data.email))) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Too many requests. Please try again later.",
        });
      }
    }),
  },
  plugins: [
    anonymous(),
    admin({ adminUserIds: env.ADMIN_USER_IDS }),
    emailOTP({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_TTL_SECONDS,
      allowedAttempts: OTP_ALLOWED_ATTEMPTS,
      // Awaited: Workers can drop a promise nobody waits for.
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }) {
        // A path we did not plan for fails loudly instead of mailing.
        if (type !== "sign-in" && type !== "email-verification") {
          throw new Error(`Unexpected OTP type: ${type}`);
        }
        await sendMail({ to: email, ...otpEmail(otp) });
      },
    }),
  ],
  advanced: {
    // The one header Cloudflare sets and clients cannot forge.
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    useSecureCookies: true,
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: true },
  },
});
