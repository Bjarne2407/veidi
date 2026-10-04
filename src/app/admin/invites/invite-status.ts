export interface InviteStatus {
  label: "Revoked" | "Full" | "Almost full" | "Active";
  tone: "plain" | "warn" | "on";
}

/** Revoked beats Full beats Almost full (from 90 % used) beats Active. */
export function inviteStatus(invite: {
  uses: number;
  maxUses: number;
  revokedAt: string | null;
}): InviteStatus {
  if (invite.revokedAt !== null) return { label: "Revoked", tone: "plain" };
  if (invite.uses >= invite.maxUses) return { label: "Full", tone: "plain" };
  if (invite.uses * 10 >= invite.maxUses * 9) return { label: "Almost full", tone: "warn" };
  return { label: "Active", tone: "on" };
}
