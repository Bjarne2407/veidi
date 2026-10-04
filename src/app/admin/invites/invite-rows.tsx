"use client";

import { cn } from "cn";
import { useState } from "react";

import type { InviteWithMembers } from "@/server/admin/access";

import { Tag } from "../parts/tag";
import { InviteActions } from "./invite-actions";
import { inviteStatus } from "./invite-status";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "30 Sep": a fixed three-letter month, because ICU's en-GB spells September "Sept".
function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const TH = "pr-3 pb-2 text-left text-xs font-semibold text-ink-3";
// Below lg a row is a block: label and status on one line, then the rest full width.
const TD = "col-span-2 lg:table-cell lg:border-t lg:border-rule lg:py-2 lg:pr-3 lg:align-middle";

function People({ invite, id }: { invite: InviteWithMembers; id: string }) {
  return (
    <tr id={id} className="block lg:table-row">
      <td colSpan={5} className="block pt-2 lg:table-cell lg:pt-0">
        {invite.members.length === 0 ? (
          <p className="bg-paper text-ink-2 rounded-md p-3 text-sm">Nobody yet.</p>
        ) : (
          <ul className="bg-paper grid gap-x-6 gap-y-1.5 rounded-md p-3 text-sm lg:grid-cols-3">
            {invite.members.map((member) => (
              <li key={member.id} className="flex min-w-0 justify-between gap-3">
                <span className="text-ink min-w-0 font-semibold break-words">
                  {member.email ?? "Guest"}
                </span>
                <span className="text-ink-3 text-xs whitespace-nowrap">
                  joined {formatDay(member.joinedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </td>
    </tr>
  );
}

function InviteRow({ invite }: { invite: InviteWithMembers }) {
  const [open, setOpen] = useState(false);
  const status = inviteStatus(invite);
  const peopleId = `invite-people-${invite.code}`;
  const share = invite.maxUses > 0 ? Math.min(1, invite.uses / invite.maxUses) : 0;
  return (
    <>
      <tr className="border-rule grid grid-cols-[1fr_auto] items-center gap-y-2 border-t py-3 first:border-t-0 lg:table-row lg:border-t-0 lg:py-0">
        <td className={cn(TD, "col-span-1 min-w-0 font-semibold break-words")}>{invite.label}</td>
        <td className={cn(TD, "lg:whitespace-nowrap")}>
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap tabular-nums lg:w-24">
              {invite.uses} of {invite.maxUses}
            </span>
            <div className="bg-paper-3 h-1.5 min-w-0 flex-1 overflow-hidden rounded-pill lg:w-24 lg:flex-none">
              <div className="bg-brand h-full rounded-pill" style={{ width: `${share * 100}%` }} />
            </div>
          </div>
        </td>
        <td className={cn(TD, "text-ink-2 text-sm")}>{formatDay(invite.createdAt)}</td>
        <td className={cn(TD, "col-span-1 col-start-2 row-start-1 justify-self-end")}>
          <Tag tone={status.tone}>{status.label}</Tag>
        </td>
        <td className={cn(TD, "lg:pr-0")}>
          <InviteActions
            code={invite.code}
            revoked={invite.revokedAt !== null}
            peopleId={peopleId}
            peopleOpen={open}
            onTogglePeople={() => {
              setOpen((was) => !was);
            }}
          />
        </td>
      </tr>
      {open ? <People invite={invite} id={peopleId} /> : null}
    </>
  );
}

export function InviteRows({ invites }: { invites: InviteWithMembers[] }) {
  if (invites.length === 0) return <p className="text-ink-2 text-sm">No invites yet.</p>;
  return (
    <table className="block w-full lg:table lg:border-collapse">
      <thead className="sr-only lg:not-sr-only lg:table-header-group">
        <tr>
          <th className={TH}>Label</th>
          <th className={TH}>Used</th>
          <th className={TH}>Created</th>
          <th className={TH}>Status</th>
          <th className={TH}>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="block lg:table-row-group">
        {invites.map((invite) => (
          <InviteRow key={invite.code} invite={invite} />
        ))}
      </tbody>
    </table>
  );
}
