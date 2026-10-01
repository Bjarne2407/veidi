import { phrasesFor } from "@/server/admin/report-phrases";
import { listReports } from "@/server/admin/reports";

import { ReportRow } from "./report-row";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const reports = await listReports();
  const phrases = phrasesFor(reports.flatMap((r) => (r.itemId ? [r.itemId] : [])));

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Reports</h2>
      <ul className="flex flex-col gap-3">
        {reports.map((r) => (
          <ReportRow key={r.id} {...r} phrase={r.itemId ? (phrases.get(r.itemId) ?? null) : null} />
        ))}
      </ul>
    </div>
  );
}
