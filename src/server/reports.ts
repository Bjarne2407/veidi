import { and, count, eq, gte } from "drizzle-orm";

import type { PostReportRequest } from "@/contracts/api";
import { db } from "@/server/db/client";
import { report } from "@/server/db/schema";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";

export const MAX_REPORTS_PER_DAY = 20;

// Rolling 24 hours. Count-then-insert: a concurrent burst may slip a report or two past the
// limit, which is fine for an abuse limit.
export async function isOverReportLimit(userId: string, now: Date): Promise<boolean> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: count() })
    .from(report)
    .where(and(eq(report.userId, userId), gte(report.createdAt, since)));
  return (row?.n ?? 0) >= MAX_REPORTS_PER_DAY;
}

// One statement. userId comes from the session, never from the body.
export async function insertReport(userId: string, body: PostReportRequest): Promise<string> {
  const [row] = await db
    .insert(report)
    .values({
      userId,
      itemId: body.itemId,
      category: body.category,
      note: body.note,
      context: body.context,
    })
    .returning({ id: report.id });
  if (!row) throw new Error("report insert returned no row");
  return row.id;
}

// A notification only (P9): no report content or reporter data leaves the database.
// The operator reads the report in /admin.
function reportMail(reportId: string): { subject: string; text: string; html: string } {
  const adminUrl = `${env.BETTER_AUTH_URL ?? ""}/admin`;
  return {
    subject: "New report",
    text: `New report ${reportId}, see ${adminUrl}`,
    html: `<p>New report ${reportId}, see <a href="${adminUrl}">${adminUrl}</a></p>`,
  };
}

// Throws when the mail is rejected; the route catches it, the report is already stored.
export async function sendReportMail(reportId: string): Promise<void> {
  if (env.OPERATOR_EMAIL === undefined) {
    console.info(`[reports] no OPERATOR_EMAIL, report ${reportId} not mailed`);
    return;
  }
  await sendMail({ to: env.OPERATOR_EMAIL, ...reportMail(reportId) });
}
