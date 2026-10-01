import { Panel } from "@/components/kit/panel";
import { getSignupMode } from "@/server/access";
import { listInvitesWithMembers } from "@/server/admin/access";
import { db } from "@/server/db/client";

import { AccessSwitch } from "./access-switch";
import { CreateInviteForm } from "./create-invite-form";
import { InviteActions } from "./invite-actions";

export const dynamic = "force-dynamic";

const JOINED = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export default async function AdminAccessPage() {
  const [mode, invites] = await Promise.all([getSignupMode(db), listInvitesWithMembers()]);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Access</h2>
      <Panel>
        <AccessSwitch mode={mode} />
      </Panel>
      <Panel>
        <CreateInviteForm />
      </Panel>
      <ul className="flex flex-col gap-3">
        {invites.map((invite) => (
          <li key={invite.code} className="min-w-0 rounded-lg bg-paper-2 px-4 py-4">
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
                  <li key={`${member.joinedAt}-${member.email ?? "guest"}`} className="break-words">
                    {member.email ?? "guest"}
                    {" · Joined "}
                    {JOINED.format(new Date(member.joinedAt))}
                  </li>
                ))}
              </ul>
            ) : null}
            <InviteActions code={invite.code} revoked={invite.revokedAt !== null} />
          </li>
        ))}
      </ul>
    </div>
  );
}
