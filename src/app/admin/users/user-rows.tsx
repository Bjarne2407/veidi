"use client";

import { UserRow, type UserRowProps } from "./user-row";

export function UserRows({ users }: { users: UserRowProps[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {users.map((u) => (
        <UserRow key={u.id} {...u} />
      ))}
    </ul>
  );
}
