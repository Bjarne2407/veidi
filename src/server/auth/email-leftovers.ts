// Rows that name an email without a foreign key to the user, so a user delete
// does not cascade to them: the per-email send counter (rate-limit.ts) and
// pending emailOTP codes in `verification`.
import { inArray } from "drizzle-orm";

import type { db } from "@/server/db/client";
import { rateLimit, verification } from "@/server/db/schema";

// Better Auth's emailOTP identifier is `<type>-otp-<email>` (toOTPIdentifier).
// The fourth type, change-email, also carries the new address; that path is closed.
const OTP_TYPES = ["sign-in", "email-verification", "forget-password"] as const;

// Takes `db` or a transaction, and the emails of the users just deleted: one statement per
// table however many. Matches each email exactly, lowercased as both writers store it.
export async function deleteEmailLeftovers(
  database: Pick<typeof db, "delete">,
  emails: readonly string[],
): Promise<void> {
  if (emails.length === 0) return;
  const addresses = emails.map((email) => email.toLowerCase());
  await database.delete(rateLimit).where(
    inArray(
      rateLimit.key,
      addresses.map((address) => `email-otp:${address}`),
    ),
  );
  await database.delete(verification).where(
    inArray(
      verification.identifier,
      addresses.flatMap((address) => OTP_TYPES.map((type) => `${type}-otp-${address}`)),
    ),
  );
}
