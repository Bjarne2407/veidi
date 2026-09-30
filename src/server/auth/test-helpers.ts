// Shared setup for auth integration tests.
import { db } from "@/server/db/client";
import { appSettings } from "@/server/db/schema";

// Sets the signup_mode row. An empty app_settings means invite mode.
export async function setSignupMode(mode: "invite" | "public"): Promise<void> {
  await db
    .insert(appSettings)
    .values({ key: "signup_mode", value: mode })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: mode } });
}
