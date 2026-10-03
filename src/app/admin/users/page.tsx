import { listUsers } from "@/server/admin/users";

import { requireAdminPage } from "../require-admin-page";
import { UserList } from "./user-list";
import type { UserRowProps } from "./user-row";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdminPage();
  const now = new Date();
  const users = await listUsers(now);
  // Only what the page draws goes to the browser.
  const rows: UserRowProps[] = users.map((u) => ({
    id: u.id,
    label: u.label,
    email: u.email,
    isGuest: u.isGuest,
    joinedAt: u.joinedAt,
    streak: u.streak,
    daysActive: u.daysActive,
    answers: u.answers,
    currentUnit: u.currentUnit,
    isBanned: u.isBanned,
    days: u.days,
    daysSinceActive: u.daysSinceActive,
  }));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold tracking-tight">People</h1>
      <UserList users={rows} now={now.toISOString()} />
    </div>
  );
}
