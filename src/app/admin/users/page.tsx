import { listUsers } from "@/server/admin/users";

import { requireAdminPage } from "../require-admin-page";
import { UserList } from "./user-list";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdminPage();
  const users = await listUsers(new Date());

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Users</h2>
      <UserList users={users} />
    </div>
  );
}
