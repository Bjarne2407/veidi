import { phrasesFor } from "@/server/admin/report-phrases";
import { listReports } from "@/server/admin/reports";

import { requireAdminPage } from "../require-admin-page";
import { ReportList } from "./report-list";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdminPage();
  const reports = await listReports();
  const phrases = phrasesFor(reports.flatMap((r) => (r.itemId ? [r.itemId] : [])));

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Reports</h2>
      <ReportList
        reports={reports.map((r) => ({
          ...r,
          phrase: r.itemId ? (phrases.get(r.itemId) ?? null) : null,
        }))}
      />
    </div>
  );
}
