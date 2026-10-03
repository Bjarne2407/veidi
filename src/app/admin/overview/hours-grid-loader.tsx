"use client";

import dynamic from "next/dynamic";

import type { PracticeHour } from "@/server/admin/overview-sessions";

// 168 cells render in the browser only, to keep the server's CPU for the rest of the page.
// The placeholder has the grid's height (7 rows of 20 px, 2 px gaps, the hour labels).
const HoursGrid = dynamic(() => import("./hours-grid").then((m) => m.HoursGrid), {
  ssr: false,
  loading: () => <div className="h-[184px] w-full" />,
});

export function HoursGridLoader({ hours }: { hours: PracticeHour[] }) {
  return <HoursGrid hours={hours} />;
}
