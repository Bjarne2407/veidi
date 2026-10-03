import { itemsFor } from "@/server/admin/content-items";
import { itemAnswerStats } from "@/server/admin/item-answers";
import { listReports } from "@/server/admin/reports";

import { requireAdminPage } from "../require-admin-page";
import { buildReportGroups } from "./build-report-groups";
import { ReportList } from "./report-list";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdminPage();
  const reports = await listReports();
  const itemIds = [...new Set(reports.flatMap((r) => (r.itemId ? [r.itemId] : [])))];
  const stats = await itemAnswerStats(itemIds);
  // Only what the page draws goes to the browser.
  return <ReportList groups={buildReportGroups(reports, itemsFor(itemIds), stats)} />;
}
