// The Better Auth instance. Plugins: anonymous, emailOTP, admin. The admin
// plugin grants admin rights at check time to users whose id is in
// ADMIN_USER_IDS; it does not write role "admin" to their row.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, formCsrfMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, anonymous, emailOTP } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import * as z from "zod";

import { runInBackground } from "@/server/background";
import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";
import { failureReason } from "@/server/failure-reason";
import { sendMail } from "@/server/mail";

import { ALLOWED_AUTH_PATHS, SIGN_IN_OTP_PATH } from "./allowed-paths";
import { consumeCookieInvite, gateUserCreate } from "./invite-gate";
import { onLinkAccount } from "./link";
import { OTP_ALLOWED_ATTEMPTS, OTP_LENGTH, OTP_TTL_SECONDS, otpEmail } from "./otp-email";
import {
  consumeAddressSend,
  consumeNetworkSend,
  GUEST_SIGN_IN_MAX,
  GUEST_SIGN_IN_PATH,
  GUEST_SIGN_IN_WINDOW_SECONDS,
  rateLimitStorage,
  SEND_OTP_BURST,
  SEND_OTP_PATH,
  tooManyRequests,
} from "./rate-limit";
import { consumeBudgetSend } from "./send-budget";
import { admitCodeSend } from "./send-gate";

const DAY_SECONDS = 60 * 60 * 24;
// What the log-in form sends. The endpoint would also take `name`, `image` and
// any other field for a new user; nothing in Veidi sets those.
const signInBody = z.strictObject({ email: z.string(), otp: z.string() });

type HookContext = Parameters<typeof admitCodeSend>[0];

// The send route's answer for a code that is not mailed (L0): "sent", as the
// endpoint would say it. The route's CSRF check has already run, in limitCodeSend,
// so this only answers.
function answerAsSent(ctx: HookContext) {
  return ctx.json({ success: true });
}

// The before hook of a code request: what it is, the send route's CSRF check,
// then the send limits in their order. Returns the limiter's 429 when one of them
// refuses, the send route's own answer when the code is not to be mailed (L0),
// nothing when it may be.
async function limitCodeSend(ctx: HookContext) {
  const body: unknown = ctx.body;
  // Only sign-in codes are mailed: the code proves the address, so there is no
  // separate verification. Rejected before the email is looked at, so the
  // answer is the same whether or not the user exists.
  const typed = z.object({ type: z.string().optional() }).safeParse(body);
  const type = typed.success ? typed.data.type : undefined;
  if (type !== "sign-in") {
    throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
  }
  // Normalise like the endpoint (lowercase, then validate) so the count is for
  // the address that is mailed. No valid email: the endpoint rejects it, uncounted.
  const raw = z.object({ email: z.string() }).safeParse(body);
  if (!raw.success) return;
  const email = raw.data.email.toLowerCase();
  if (!z.email().safeParse(email).success) return;
  // The route's own CSRF check (`use: [formCsrfMiddleware]`), called as the
  // endpoint calls it, before any counter: a request it refuses gets its 403 and
  // counts for nothing, whichever limit it would also have met. The endpoint is
  // skipped when a code is not mailed, so the check cannot wait for it. Without a
  // request (a call from server code) the middleware checks nothing.
  const { request } = ctx;
  if (request) {
    const headers = ctx.headers ?? request.headers;
    await formCsrfMiddleware({ ...ctx, request, headers, returnHeaders: true, asResponse: false });
  }
  // The network counts first, then the address. A 429 is returned, not thrown:
  // a hook's own response ends the request, and an APIError could not have
  // the limiter's body and X-Retry-After. A send that needs a proof of work
  // gets a 403 instead, which consumeNetworkSend throws.
  const now = Date.now();
  const networkFull = await consumeNetworkSend(ctx.headers, email, now);
  if (networkFull) return networkFull;
  const addressFull = await consumeAddressSend(email, now);
  if (addressFull !== null) return tooManyRequests(addressFull);
  // After the network and the address, so those count and answer the same for
  // every address. A hook's own answer ends the request: the endpoint never
  // runs, so no code is stored, replaced or deleted.
  const admitted = await admitCodeSend(ctx, email);
  if (admitted === null) return answerAsSent(ctx);
  // The day's budget last, so it counts only a code that is mailed.
  const budgetFull = await consumeBudgetSend(admitted.isNew, now);
  if (budgetFull !== null) return tooManyRequests(budgetFull);
}

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  user: {
    // Set by the sign-up gate only; input: false keeps clients from writing it.
    additionalFields: { inviteCode: { type: "string", required: false, input: false } },
  },
  session: {
    expiresIn: 90 * DAY_SECONDS,
    // Rolling: a session used at least once a day is pushed out again.
    updateAge: DAY_SECONDS,
  },
  rateLimit: {
    // On by default only in production; in the database because Workers share no memory.
    enabled: true,
    // The limiter counts through customStorage, which hashes its `<ip>|<path>` keys.
    // `storage` is ignored for counting; it keeps rate_limit in Better Auth's schema.
    storage: "database",
    customStorage: rateLimitStorage,
    customRules: {
      [SEND_OTP_PATH]: SEND_OTP_BURST,
      [GUEST_SIGN_IN_PATH]: { window: GUEST_SIGN_IN_WINDOW_SECONDS, max: GUEST_SIGN_IN_MAX },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // An allowlist: everything else Better Auth and its plugins mount is closed.
      // That covers the admin plugin's /admin/* endpoints, which would skip the
      // 12-hour rule of the admin UI under /api/admin, and the OTP endpoints that
      // reset a password, change an email or check a code without consuming it.
      if (!ALLOWED_AUTH_PATHS.has(ctx.path)) throw new APIError("NOT_FOUND");
      if (ctx.path === SIGN_IN_OTP_PATH && !signInBody.safeParse(ctx.body).success) {
        throw new APIError("BAD_REQUEST", { message: "Invalid body" });
      }
      if (ctx.path === SEND_OTP_PATH) return limitCodeSend(ctx);
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (_user, ctx) => gateUserCreate(ctx),
        after: async (created, ctx) => consumeCookieInvite(created, ctx),
      },
    },
    session: {
      create: {
        // L8: sessions keep no IP address or user agent. Rate limiting reads the
        // request header itself, so it is unaffected.
        before: () => Promise.resolve({ data: { ipAddress: null, userAgent: null } }),
        // Retention (plan 25): sign-out deletes the session row, so the login is
        // kept on the user. Awaited: Workers can drop a promise nobody waits for.
        after: async (created) => {
          await db
            .update(schema.user)
            .set({ lastSeenAt: created.createdAt })
            .where(eq(schema.user.id, created.userId));
        },
      },
    },
  },
  plugins: [
    anonymous({ onLinkAccount }),
    admin({ adminUserIds: env.ADMIN_USER_IDS }),
    emailOTP({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_TTL_SECONDS,
      allowedAttempts: OTP_ALLOWED_ATTEMPTS,
      storeOTP: "hashed",
      // Runs in the background (advanced.backgroundTasks), after the answer: the
      // learner already saw "sent", so a failed mail is logged, never thrown.
      async sendVerificationOTP({ email, otp, type }) {
        // A path we did not plan for fails loudly instead of mailing.
        if (type !== "sign-in") {
          throw new Error(`Unexpected OTP type: ${type}`);
        }
        try {
          await sendMail({ to: email, ...otpEmail(otp, env.CONTACT_EMAIL) });
        } catch (error) {
          console.error("[auth] code mail failed", { reason: failureReason(error) });
        }
      },
    }),
    // Last, as Better Auth requires. Forwards the refreshed session cookie of
    // auth.api.* calls made in Route Handlers (requireSession) to the response.
    nextCookies(),
  ],
  advanced: {
    // The one header Cloudflare sets and clients cannot forge.
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    useSecureCookies: true,
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: true },
    // What Better Auth runs after the answer, the code mail: on Workers the
    // request's waitUntil keeps it alive.
    backgroundTasks: { handler: runInBackground },
  },
});
