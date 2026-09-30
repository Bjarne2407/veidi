// Browser side of Better Auth. Plugins are added with their plan 03 steps.
import { adminClient, anonymousClient, emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [anonymousClient(), emailOTPClient(), adminClient()],
});
