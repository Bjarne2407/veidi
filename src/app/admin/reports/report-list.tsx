"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { SegmentedControl } from "../parts/segmented-control";
import type { ReportGroupProps } from "./report-group-props";
import { EMPTY_TEXT, groupsOfTab, type ReportTab, tabOptions } from "./report-tabs";

// The groups render in the browser only, like the people rows (plan 16 step 5). The head
// (h1 and tabs) is light and stays in the server HTML.
const ReportBoard = dynamic(() => import("./report-board").then((m) => m.ReportBoard), {
  ssr: false,
});

export function ReportList({ groups }: { groups: ReportGroupProps[] }) {
  const [tab, setTab] = useState<ReportTab>("open");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-xl font-bold tracking-tight">Reports</h1>
        <SegmentedControl options={tabOptions(groups)} value={tab} onChange={setTab} />
      </div>
      <ReportBoard groups={groupsOfTab(groups, tab)} empty={EMPTY_TEXT[tab]} />
    </div>
  );
}
