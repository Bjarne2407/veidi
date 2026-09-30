// Code-send limits. Better Auth's own limiter keys by IP + path, so the per-IP
// rule is a customRule and the per-email rule is a before hook that consumes
// from the same rate_limit table in one atomic statement.
import { sql } from "drizzle-orm";

import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema";

export const SEND_OTP_PATH = "/email-otp/send-verification-otp";
// OTP endpoints that reset a password or change an email. Veidi has no
// passwords and no email change, so these are closed (404) before they can mail.
export const CLOSED_OTP_PATHS: readonly string[] = [
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
  // Consumes an email-verification code, which is never issued.
  "/email-otp/verify-email",
];

export const SEND_OTP_MAX = 5;
// One window for both keys, so Better Auth's pruning (older than its longest
// window) never deletes a per-email row early.
export const SEND_OTP_WINDOW_SECONDS = 10 * 60;

// Counts one send for this email. Returns true while it is within the limit.
export async function consumeEmailSend(email: string, now: number = Date.now()): Promise<boolean> {
  const key = `email-otp:${email.trim().toLowerCase()}`;
  const expired = sql`${rateLimit.lastRequest} <= ${now - SEND_OTP_WINDOW_SECONDS * 1000}`;
  const rows = await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimit.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${expired} THEN ${now} ELSE ${rateLimit.lastRequest} END`,
      },
    })
    .returning({ count: rateLimit.count });
  return (rows[0]?.count ?? 1) <= SEND_OTP_MAX;
}
