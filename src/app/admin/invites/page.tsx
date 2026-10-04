import { getSignupMode } from "@/server/access";
import { listInvitesWithMembers } from "@/server/admin/access";
import { db } from "@/server/db/client";

import { AdminPanel } from "../parts/admin-panel";
import { requireAdminPage } from "../require-admin-page";
import { CreateInviteForm } from "./create-invite-form";
import { InviteList } from "./invite-list";
import { SignUpPanel } from "./sign-up-panel";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  await requireAdminPage();
  const [mode, invites] = await Promise.all([getSignupMode(db), listInvitesWithMembers()]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <h1 className="text-xl font-semibold text-ink lg:col-span-12">Invites</h1>
      <AdminPanel title="New invite" className="lg:col-span-8">
        <CreateInviteForm />
      </AdminPanel>
      <SignUpPanel mode={mode} className="lg:col-span-4" />
      <div className="bg-paper-2 min-w-0 rounded-tile p-4 lg:col-span-12">
        <InviteList invites={invites} />
      </div>
    </div>
  );
}
