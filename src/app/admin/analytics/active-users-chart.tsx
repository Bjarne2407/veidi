"use client";

import dynamic from "next/dynamic";

import type { DailyActiveUsers } from "@/server/admin/analytics";

// Recharts renders in the browser only: it is heavy for a Workers Free request (10 ms
// CPU). The placeholder has the chart's height so the page does not jump.
const ActiveUsersBars = dynamic(
  () => import("./active-users-bars").then((m) => m.ActiveUsersBars),
  {
    ssr: false,
    loading: () => <div className="h-50 w-full" />,
  },
);

export function ActiveUsersChart({ data }: { data: DailyActiveUsers[] }) {
  return <ActiveUsersBars data={data} />;
}
