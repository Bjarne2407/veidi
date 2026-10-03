import { Panel } from "@/components/kit/panel";
import { getSignupMode } from "@/server/access";
import { listInvitesWithMembers } from "@/server/admin/access";
import { db } from "@/server/db/client";

import { AccessSwitch } from "../access-switch";
import { requireAdminPage } from "../require-admin-page";
import { CreateInviteForm } from "./create-invite-form";
import { InviteList } from "./invite-list";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  await requireAdminPage();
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
      <InviteList invites={invites} />
    </div>
  );
}
