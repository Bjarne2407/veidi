"use client";

import dynamic from "next/dynamic";

import type { ReportRowProps } from "./report-row";

// The rows render in the browser only, like the users list (plan 16 step 5).
const ReportRows = dynamic(() => import("./report-rows").then((m) => m.ReportRows), {
  ssr: false,
});

export function ReportList({ reports }: { reports: ReportRowProps[] }) {
  return <ReportRows reports={reports} />;
}
