import { DrizzleQueryError } from "drizzle-orm";

// What a failed statement may log. Drizzle's message quotes the statement's
// parameters (user ids, an invite code); the driver's reason underneath does not.
export function failureReason(error: unknown): string {
  const source = error instanceof DrizzleQueryError ? error.cause : error;
  return source instanceof Error ? source.message : "unknown";
}
