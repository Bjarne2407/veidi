"use client";

import dynamic from "next/dynamic";

import type { InviteWithMembers } from "@/server/admin/access";

// The rows render in the browser only, like the users and reports lists: the member
// lists grow with every sign-up, and a Workers Free request has 10 ms CPU (plan 16 step 5).
const InviteRows = dynamic(() => import("./invite-rows").then((m) => m.InviteRows), {
  ssr: false,
});

export function InviteList({ invites }: { invites: InviteWithMembers[] }) {
  return <InviteRows invites={invites} />;
}
