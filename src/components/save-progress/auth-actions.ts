// The account calls behind the save-progress and delete-account UI, turned into
// plain results so the screens never see the auth client or fetch.
import { authClient } from "@/client/auth-client";
import { deleteAccountResponseSchema } from "@/contracts/api";

import type { SaveErrorKind, SaveResult } from "./copy";

interface AuthError {
  status: number;
  code?: string | undefined;
}

// Codes from better-auth's email-otp plugin (EMAIL_OTP_ERROR_CODES): OTP_EXPIRED
// and INVALID_OTP are 400, TOO_MANY_ATTEMPTS is 403. 429 comes from Better Auth's
// rate limiter and from our per-email send limit. Any other failed response is
// "unknown"; "signup-closed" is the invite gate (user.create.before), so it only
// shows once a correct code is verified; "network" is only for a fetch that rejects (see run).
export function errorKind(error: AuthError): SaveErrorKind {
  if (error.status === 429) return "rate-limited";
  if (error.code === "OTP_EXPIRED") return "expired";
  if (error.code === "TOO_MANY_ATTEMPTS") return "too-many-tries";
  if (error.code === "INVALID_OTP") return "wrong";
  if (error.status === 403 && error.code === "signup_closed") return "signup-closed";
  return "unknown";
}

async function run(call: () => Promise<{ error: AuthError | null }>): Promise<SaveResult> {
  try {
    const { error } = await call();
    return error ? { ok: false, error: errorKind(error) } : { ok: true };
  } catch (error) {
    // better-fetch rethrows when fetch itself rejects (offline, DNS): log, then
    // tell the learner to check the connection.
    console.warn("Auth request failed", error);
    return { ok: false, error: "network" };
  }
}

export function sendCode(email: string): Promise<SaveResult> {
  return run(() => authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }));
}

/** Signs in with the code. The guest cookie goes along, so the server links the guest's progress. */
export function verifyCode(email: string, otp: string): Promise<SaveResult> {
  return run(() => authClient.signIn.emailOtp({ email, otp }));
}

/**
 * Deletes the signed-in account. True only for a 200 with `{ isDeleted: true }`.
 * The response also expires the session cookies, so there is no sign-out call.
 */
export async function deleteAccount(): Promise<boolean> {
  try {
    const res = await fetch("/api/account", { method: "DELETE" });
    if (!res.ok) return false;
    return deleteAccountResponseSchema.safeParse(await res.json()).success;
  } catch (error) {
    // Offline, or a body that is not JSON: the account may still exist, so say so.
    console.warn("Account deletion failed", error);
    return false;
  }
}
