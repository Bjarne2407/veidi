// Admin reports inbox (plan 16). One SQL statement per function.
import { desc, eq, sql } from "drizzle-orm";

import {
  type PatchReportResponse,
  type ReportCategory,
  reportCategorySchema,
  type ReportContext,
} from "@/contracts/api";
import { db } from "@/server/db/client";
import { invite, report, user } from "@/server/db/schema";

export interface ReportReporter {
  /** Null for a guest. */
  email: string | null;
  /** Label of the invite the reporter joined through; null without one. */
  inviteLabel: string | null;
}

export interface AdminReport {
  id: string;
  itemId: string | null;
  category: ReportCategory;
  note: string;
  context: ReportContext;
  createdAt: string;
  resolvedAt: string | null;
  reporter: ReportReporter;
}

// Open reports first, newest first within open and within resolved. The reporter comes
// from left joins in the same statement, so a report always lists (the user FK cascades,
// the joins are only defensive).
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
      email: sql<
        string | null
      >`case when coalesce(${user.isAnonymous}, false) then null else ${user.email} end`,
      inviteLabel: invite.label,
    })
    .from(report)
    .leftJoin(user, eq(user.id, report.userId))
    .leftJoin(invite, eq(invite.code, user.inviteCode))
    .orderBy(sql`${report.resolvedAt} is not null`, desc(report.createdAt), report.id);
  return rows.map(({ email, inviteLabel, ...row }) => ({
    ...row,
    reporter: { email, inviteLabel },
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
