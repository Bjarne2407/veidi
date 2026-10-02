// Access control for sign-up (plan 07). The Better Auth user-create hook calls
// these; the hook itself lives in src/server/auth/index.ts.
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import * as z from "zod";

import type { db } from "@/server/db/client";
import { appSettings, invite } from "@/server/db/schema";

// The db or a transaction on it.
export type Executor = Pick<typeof db, "select" | "update">;

// The invite cookie the /invite/[code] route sets and the sign-up hook reads.
// __Host-: a browser takes it only with Secure, Path=/ and no Domain, so a
// sibling host can't set it for the whole domain. Deleting it needs the same.
export const INVITE_COOKIE = "__Host-veidi_invite";
export const INVITE_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // seconds

// Postgres refuses U+0000 in a text parameter, so such a code would be a 500
// where the cookie is read.
export const inviteCodeSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !value.includes("\u0000"));

export type SignupMode = "invite" | "public";

// Closed beta by default: a missing or unknown row means invite. Never cached,
// so flipping the row takes effect on the next request.
export async function getSignupMode(executor: Executor): Promise<SignupMode> {
  const [row] = await executor
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, "signup_mode"));
  return row?.value === "public" ? "public" : "invite";
}

// One conditional UPDATE: it row-locks, so parallel consumers of a single-use
// invite cannot both win. False for unknown, revoked or used-up codes.
export async function consumeInvite(executor: Executor, code: string): Promise<boolean> {
  const rows = await executor
    .update(invite)
    .set({ uses: sql`${invite.uses} + 1` })
    .where(and(eq(invite.code, code), isNull(invite.revokedAt), lt(invite.uses, invite.maxUses)))
    .returning({ code: invite.code });
  return rows.length === 1;
}

// Read-only check for the user.create.before hook; consumption happens in the
// after hook.
export async function isInviteUsable(executor: Executor, code: string): Promise<boolean> {
  const rows = await executor
    .select({ code: invite.code })
    .from(invite)
    .where(and(eq(invite.code, code), isNull(invite.revokedAt), lt(invite.uses, invite.maxUses)));
  return rows.length === 1;
}
