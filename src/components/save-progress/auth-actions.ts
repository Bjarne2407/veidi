// The account calls behind the save-progress and delete-account UI, turned into
// plain results so the screens never see the auth client or fetch.
import { z } from "zod";

import { authClient } from "@/client/auth-client";
import { POW_HEADER, solveChallenge } from "@/client/proof-of-work";
import { queueFor } from "@/client/queue";
import { createSync } from "@/client/sync";
import { deleteAccountResponseSchema } from "@/contracts/api";

import type { SaveErrorKind, SaveResult } from "./copy";

interface AuthError {
  status: number;
  code?: string | undefined;
}

const POW_REQUIRED = "POW_REQUIRED";
// What a POW_REQUIRED answer adds to Better Auth's error body.
const proofRequiredSchema = z.object({ challenge: z.string() });

// Codes from better-auth's email-otp plugin (EMAIL_OTP_ERROR_CODES): OTP_EXPIRED
// and INVALID_OTP are 400, TOO_MANY_ATTEMPTS is 403. 429 comes from Better Auth's
// rate limiter and from our send limits. A 403 POW_REQUIRED that reaches here is
// a send whose proof of work didn't get it through (see sendCode), shown like a
// rate limit. Any other failed response is
// "unknown"; "signup-closed" is the invite gate (user.create.before), so it only
// shows once a correct code is verified; "network" is only for a fetch that rejects (see run).
export function errorKind(error: AuthError): SaveErrorKind {
  if (error.status === 429) return "rate-limited";
  if (error.status === 403 && error.code === POW_REQUIRED) return "rate-limited";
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

// The solved header value for a POW_REQUIRED answer, or null when the answer
// carries no challenge or the solve fails.
async function proofFor(error: AuthError): Promise<string | null> {
  const body = proofRequiredSchema.safeParse(error);
  if (!body.success) return null;
  try {
    return await solveChallenge(body.data.challenge);
  } catch (cause) {
    console.warn("Proof of work failed", cause);
    return null;
  }
}

/**
 * Asks for a sign-in code. Above the server's network threshold the answer is a
 * 403 POW_REQUIRED with a challenge: it is solved and the request repeated once
 * with the solution. The caller keeps its sending state for the whole of it.
 */
export function sendCode(email: string): Promise<SaveResult> {
  const request = { email, type: "sign-in" } as const;
  return run(async () => {
    const first = await authClient.emailOtp.sendVerificationOtp(request);
    if (first.error?.status !== 403 || first.error.code !== POW_REQUIRED) return first;
    const proof = await proofFor(first.error);
    // Without a proof the first answer stands, and errorKind shows it as a rate limit.
    if (proof === null) return first;
    return authClient.emailOtp.sendVerificationOtp({
      ...request,
      fetchOptions: { headers: { [POW_HEADER]: proof } },
    });
  });
}

/** Signs in with the code. The guest cookie goes along, so the server links the guest's progress. */
export function verifyCode(email: string, otp: string): Promise<SaveResult> {
  return run(() => authClient.signIn.emailOtp({ email, otp }));
}

/**
 * Sends what is left in a guest's outbox, so linking cannot strand answers that
 * only exist on this device. True only when the queue reads back empty; an
 * unreadable queue counts as not flushed.
 */
export async function flushGuestOutbox(
  guestId: string,
  options: { fetch?: typeof fetch } = {},
): Promise<boolean> {
  try {
    // One-shot engine: never started, so no retry timer outlives the call.
    const queue = queueFor(guestId);
    const sync = createSync({ queue, userId: guestId, ...options });
    await sync.flush();
    sync.stop();
    // Re-read the queue itself: the engine falls back to an empty snapshot when
    // the read fails, which would look like "nothing left". A failed read throws here.
    return (await queue.pending()).length === 0;
  } catch (error) {
    console.warn("Guest outbox flush failed", error);
    return false;
  }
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
