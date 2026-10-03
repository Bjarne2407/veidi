import type { ReportCategory } from "@/contracts/api";
import type { AdminReport } from "@/server/admin/reports";

export interface ReportGroup {
  key: string;
  itemId: string | null;
  /** Newest first. */
  reports: AdminReport[];
  count: number;
  /** Newest report's createdAt. */
  createdAt: string;
  category: ReportCategory;
  resolved: boolean;
  /** First line of the newest note; only for a report without an item. */
  note: string | null;
}

// One group per item and resolved state; a report without an item stands alone.
// Groups come back newest first.
export function groupReports(reports: AdminReport[]): ReportGroup[] {
  const sorted = [...reports].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
  );
  const groups = new Map<string, AdminReport[]>();
  for (const r of sorted) {
    const resolved = r.resolvedAt !== null;
    const key = r.itemId === null ? `report:${r.id}` : `${resolved ? "done" : "open"}:${r.itemId}`;
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  return [...groups].flatMap(([key, list]) => {
    const [newest] = list;
    if (!newest) return [];
    return [
      {
        key,
        itemId: newest.itemId,
        reports: list,
        count: list.length,
        createdAt: newest.createdAt,
        category: newest.category,
        resolved: newest.resolvedAt !== null,
        note: newest.itemId === null ? (newest.note.split("\n")[0] ?? "") : null,
      },
    ];
  });
}
