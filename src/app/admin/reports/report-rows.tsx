"use client";

import { ReportRow, type ReportRowProps } from "./report-row";

export function ReportRows({ reports }: { reports: ReportRowProps[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {reports.map((r) => (
        <ReportRow key={r.id} {...r} />
      ))}
    </ul>
  );
}
