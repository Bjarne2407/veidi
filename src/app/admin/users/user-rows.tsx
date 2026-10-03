"use client";

import { PeopleTable } from "./people-table";
import { UserRow, type UserRowProps } from "./user-row";

// The table from `lg` up, the rows below it (plan 46 step 3 turns these into the phone rows).
export function UserRows({ users, now }: { users: UserRowProps[]; now: string }) {
  return (
    <>
      <PeopleTable users={users} now={now} />
      <ul className="flex flex-col gap-3 lg:hidden">
        {users.map((u) => (
          <UserRow key={u.id} {...u} />
        ))}
      </ul>
    </>
  );
}
