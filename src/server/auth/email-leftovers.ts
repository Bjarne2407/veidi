// Rows that name an email without a foreign key to the user, so a user delete
// does not cascade to them: the per-email send counter (rate-limit.ts) and
// pending emailOTP codes in `verification`.
import { eq, inArray } from "drizzle-orm";

import type { db } from "@/server/db/client";
import { rateLimit, verification } from "@/server/db/schema";

// Better Auth's emailOTP identifier is `<type>-otp-<email>` (toOTPIdentifier).
// The fourth type, change-email, also carries the new address; that path is closed.
const OTP_TYPES = ["sign-in", "email-verification", "forget-password"] as const;

// Takes `db` or a transaction. Matches the email exactly, lowercased as both writers store it.
export async function deleteEmailLeftovers(
  database: Pick<typeof db, "delete">,
  email: string,
): Promise<void> {
  const address = email.toLowerCase();
  await database.delete(rateLimit).where(eq(rateLimit.key, `email-otp:${address}`));
  await database.delete(verification).where(
    inArray(
      verification.identifier,
      OTP_TYPES.map((type) => `${type}-otp-${address}`),
    ),
  );
}
