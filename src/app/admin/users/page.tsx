import { listUsers } from "@/server/admin/users";

import { UserRow } from "./user-row";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const users = await listUsers(new Date());

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Users</h2>
      <ul className="flex flex-col gap-3">
        {users.map((u) => (
          <UserRow key={u.id} {...u} />
        ))}
      </ul>
    </div>
  );
}
