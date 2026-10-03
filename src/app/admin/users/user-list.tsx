"use client";

import dynamic from "next/dynamic";

import type { UserRowProps } from "./user-row";

// The rows render in the browser only: server-rendering 500 of them costs more CPU
// than a Workers Free request may use (plan 16 step 5).
const UserRows = dynamic(() => import("./user-rows").then((m) => m.UserRows), { ssr: false });

export function UserList({ users, now }: { users: UserRowProps[]; now: string }) {
  return <UserRows users={users} now={now} />;
}
