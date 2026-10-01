// Admin access control (plan 16): the signup switch and the invite links.
// One SQL statement per function.
import { desc, eq, sql } from "drizzle-orm";

import type { Invite, SignupMode } from "@/contracts/api";
import { db } from "@/server/db/client";
import { appSettings, invite, user } from "@/server/db/schema";

interface InviteMember {
  id: string;
  // Null for a guest, who has no real email.
  email: string | null;
  joinedAt: string;
}

export interface InviteWithMembers extends Invite {
  members: InviteMember[];
}

const CODE_BYTES = 16;

// 128 random bits, URL-safe base64 without padding (22 characters).
function newInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function toInvite(row: typeof invite.$inferSelect): Invite {
  return {
    code: row.code,
    label: row.label,
    maxUses: row.maxUses,
    uses: row.uses,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function setSignupMode(mode: SignupMode): Promise<SignupMode> {
  await db
    .insert(appSettings)
    .values({ key: "signup_mode", value: mode })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: mode } });
  return mode;
}

export async function createInvite(label: string, maxUses: number): Promise<Invite> {
  const [row] = await db
    .insert(invite)
    .values({ code: newInviteCode(), label, maxUses })
    .returning();
  if (!row) throw new Error("invite insert returned no row");
  return toInvite(row);
}

// Revoking twice keeps the first revokedAt. Null for an unknown code.
export async function revokeInvite(code: string): Promise<Invite | null> {
  const [row] = await db
    .update(invite)
    .set({ revokedAt: sql`coalesce(${invite.revokedAt}, now())` })
    .where(eq(invite.code, code))
    .returning();
  return row ? toInvite(row) : null;
}

// Newest invite first, each with the people who joined through it (oldest first).
export async function listInvitesWithMembers(): Promise<InviteWithMembers[]> {
  const rows = await db
    .select({
      invite,
      memberId: user.id,
      email: user.email,
      isAnonymous: user.isAnonymous,
      joinedAt: user.createdAt,
    })
    .from(invite)
    .leftJoin(user, eq(user.inviteCode, invite.code))
    .orderBy(desc(invite.createdAt), invite.code, user.createdAt, user.id);

  const byCode = new Map<string, InviteWithMembers>();
  for (const row of rows) {
    let entry = byCode.get(row.invite.code);
    if (!entry) {
      entry = { ...toInvite(row.invite), members: [] };
      byCode.set(row.invite.code, entry);
    }
    if (row.joinedAt && row.memberId && row.email !== null) {
      entry.members.push({
        id: row.memberId,
        email: row.isAnonymous ? null : row.email,
        joinedAt: row.joinedAt.toISOString(),
      });
    }
  }
  return [...byCode.values()];
}
