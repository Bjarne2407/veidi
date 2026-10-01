// Admin reports inbox (plan 16). One SQL statement per function.
import { desc, eq, sql } from "drizzle-orm";

import {
  type PatchReportResponse,
  type ReportCategory,
  reportCategorySchema,
  type ReportContext,
} from "@/contracts/api";
import { db } from "@/server/db/client";
import { report } from "@/server/db/schema";

export interface AdminReport {
  id: string;
  itemId: string | null;
  category: ReportCategory;
  note: string;
  context: ReportContext;
  createdAt: string;
  resolvedAt: string | null;
}

// Open reports first, newest first within open and within resolved.
export async function listReports(): Promise<AdminReport[]> {
  const rows = await db
    .select({
      id: report.id,
      itemId: report.itemId,
      category: report.category,
      note: report.note,
      context: report.context,
      createdAt: report.createdAt,
      resolvedAt: report.resolvedAt,
    })
    .from(report)
    .orderBy(sql`${report.resolvedAt} is not null`, desc(report.createdAt), report.id);
  return rows.map((row) => ({
    ...row,
    category: reportCategorySchema.parse(row.category),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  }));
}

// Resolving twice keeps the first resolvedAt; reopening clears it. Null for an unknown id.
export async function setReportResolved(
  id: string,
  isResolved: boolean,
): Promise<PatchReportResponse | null> {
  const [row] = await db
    .update(report)
    .set({ resolvedAt: isResolved ? sql`coalesce(${report.resolvedAt}, now())` : null })
    .where(eq(report.id, id))
    .returning({ id: report.id, resolvedAt: report.resolvedAt });
  return row ? { id: row.id, resolvedAt: row.resolvedAt?.toISOString() ?? null } : null;
}
