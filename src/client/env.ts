// Public build-time values. Next inlines NEXT_PUBLIC_* only when read by
// their full name, so each key is spelled out here.
import { z } from "zod";

const clientEnvSchema = z.object({
  // Git commit the app was built from, shown in reports (plan 12).
  NEXT_PUBLIC_COMMIT: z.string().trim().min(1).default("dev"),
});

export const clientEnv = clientEnvSchema.parse({
  NEXT_PUBLIC_COMMIT: process.env.NEXT_PUBLIC_COMMIT,
});
