"use client";

import type { InviteWithMembers } from "@/server/admin/access";

import { InviteActions } from "./invite-actions";

const JOINED = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export function InviteRows({ invites }: { invites: InviteWithMembers[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {invites.map((invite) => (
        <li key={invite.code} className="min-w-0 rounded-lg bg-paper-2 px-4 pt-4 pb-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 font-semibold break-words text-ink">{invite.label}</span>
            <span className="text-ink-2">
              {invite.uses} / {invite.maxUses}
            </span>
          </div>
          {invite.revokedAt ? <p className="text-ink-2">Revoked</p> : null}
          {invite.members.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-1 text-ink-2">
              {invite.members.map((member) => (
                <li key={member.id} className="break-words">
                  {member.email ?? "Guest"}
                  {" · joined "}
                  {JOINED.format(new Date(member.joinedAt))}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-2">
            <InviteActions code={invite.code} revoked={invite.revokedAt !== null} />
          </div>
        </li>
      ))}
    </ul>
  );
}
