import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

// An empty database with signup open: the app is invite-only by default.
export async function freshDatabase(): Promise<void> {
  await resetDatabase();
  await setSignupMode("public");
}
