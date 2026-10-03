import type { ItemInfo } from "@/server/admin/content-items";
import type { ItemAnswerStats } from "@/server/admin/item-answers";
import type { AdminReport } from "@/server/admin/reports";

import { groupReports, type ReportGroup } from "../parts/group-reports";
import type { ReportCardProps, ReportGroupProps } from "./report-group-props";
import { CATEGORY_LABELS, MODE_LABELS } from "./report-labels";

function whoOf(r: AdminReport): string {
  if (r.reporter.email !== null) return r.reporter.email;
  return r.reporter.inviteLabel === null ? "Guest" : `Guest · ${r.reporter.inviteLabel}`;
}

function cardOf(r: AdminReport): ReportCardProps {
  return {
    id: r.id,
    who: whoOf(r),
    createdAt: r.createdAt,
    note: r.note,
    exercise: r.context.mode === undefined ? null : MODE_LABELS[r.context.mode],
    typed: r.context.answer === undefined || r.context.answer === "" ? null : r.context.answer,
    page: r.context.path,
    version: r.context.appVersion,
  };
}

// The Estonian phrase, the item id, the first note line or the category label.
function titleOf(g: ReportGroup, item: ItemInfo | undefined, category: string): string {
  if (g.itemId !== null) return item?.et ?? g.itemId;
  const firstLine = (g.note ?? "").trim();
  return firstLine === "" ? category : firstLine;
}

// The groups for the page, newest report first, with only the fields it draws.
export function buildReportGroups(
  reports: AdminReport[],
  items: ReadonlyMap<string, ItemInfo>,
  stats: ReadonlyMap<string, ItemAnswerStats>,
): ReportGroupProps[] {
  return groupReports(reports).map((g) => {
    const item = g.itemId === null ? undefined : items.get(g.itemId);
    const category = CATEGORY_LABELS[g.category];
    const resolvedTimes = g.reports.flatMap((r) => (r.resolvedAt === null ? [] : [r.resolvedAt]));
    const answers = g.itemId === null ? undefined : stats.get(g.itemId);
    return {
      key: g.key,
      resolved: g.resolved,
      title: titleOf(g, item, category),
      isEstonian: item !== undefined,
      en: item?.en ?? null,
      where: item ? `Unit ${item.unit} · ${item.lessonTitle}` : null,
      itemId: g.itemId,
      audio: item?.audio ?? null,
      answers: answers && answers.attempts > 0 ? answers : null,
      category,
      kinds: [...new Set(g.reports.map((r) => CATEGORY_LABELS[r.category]))],
      count: g.count,
      createdAt: g.createdAt,
      resolvedAt: resolvedTimes.sort().at(-1) ?? null,
      reports: g.reports.map(cardOf),
    };
  });
}
