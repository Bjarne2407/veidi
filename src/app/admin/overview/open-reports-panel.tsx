"use client";

import { useState } from "react";

import type { ReportCategory } from "@/contracts/api";
import type { ItemInfo } from "@/server/admin/content-items";

import { AdminPanel } from "../parts/admin-panel";
import { timeAgo } from "../parts/time-ago";

// Same wording as src/app/admin/reports/report-row.tsx, which does not export it.
const CATEGORY_LABELS: Record<ReportCategory, string> = {
  estonian: "Estonian is wrong",
  translation: "Translation is wrong",
  audio: "Audio sounds wrong",
  bug: "App bug",
  other: "Other",
};

// What the panel draws of one open report group; the page sends only these, so no report
// text beyond the three shown reaches the browser.
export interface OpenReportGroup {
  key: string;
  itemId: string | null;
  count: number;
  createdAt: string;
  category: ReportCategory;
  note: string | null;
}

// `groups` are the open ones to show, newest first. `now` is for tests; in the browser it is
// the clock.
export function OpenReportsPanel({
  groups,
  items,
  now,
}: {
  groups: OpenReportGroup[];
  items: ReadonlyMap<string, ItemInfo>;
  now?: number;
}) {
  const [at] = useState(() => now ?? Date.now());
  return (
    <AdminPanel title="Open reports" link={{ href: "/admin/reports", label: "All reports" }}>
      {groups.length === 0 ? (
        <p className="text-ink-2 text-sm">No open reports.</p>
      ) : (
        <ul>
          {groups.map((g) => {
            const item = g.itemId === null ? undefined : items.get(g.itemId);
            const title = g.itemId === null ? g.note : (item?.et ?? g.itemId);
            const where = item ? ` · Unit ${item.unit} · ${item.lessonTitle}` : "";
            return (
              <li
                key={g.key}
                className="border-rule border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    lang={item ? "et" : undefined}
                    className="min-w-0 font-semibold break-words"
                  >
                    {title}
                  </span>
                  <time
                    dateTime={g.createdAt}
                    suppressHydrationWarning
                    className="text-ink-3 text-xs whitespace-nowrap tabular-nums"
                  >
                    {timeAgo(new Date(g.createdAt), at)}
                  </time>
                </div>
                {item ? <p className="text-ink-2 text-sm break-words">{item.en}</p> : null}
                <p className="text-ink-3 mt-0.5 text-xs">
                  {CATEGORY_LABELS[g.category]}
                  {g.count > 1 ? `, ${g.count} reports` : ""}
                  {where}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPanel>
  );
}
