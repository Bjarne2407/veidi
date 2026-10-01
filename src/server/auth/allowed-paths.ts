// The Better Auth endpoints the app calls. The before hook in index.ts answers
// 404 on every other path Better Auth or a plugin mounts, so an upgrade cannot
// add surface. Paths are the declared ones (`ctx.path`), without /api/auth.
import { GUEST_SIGN_IN_PATH, SEND_OTP_PATH } from "./rate-limit";

export const SIGN_IN_OTP_PATH = "/sign-in/email-otp";

export const ALLOWED_AUTH_PATHS: ReadonlySet<string> = new Set([
  // authClient.useSession / getSession, and auth.api.getSession in the guards.
  "/get-session",
  "/sign-out",
  GUEST_SIGN_IN_PATH,
  SEND_OTP_PATH,
  SIGN_IN_OTP_PATH,
]);
