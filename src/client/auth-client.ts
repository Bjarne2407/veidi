// Browser side of Better Auth. Its plugins mirror the server's in src/server/auth.
import { adminClient, anonymousClient, emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [anonymousClient(), emailOTPClient(), adminClient()],
});
