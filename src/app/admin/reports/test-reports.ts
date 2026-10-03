import type { ItemInfo } from "@/server/admin/content-items";
import type { AdminReport } from "@/server/admin/reports";

import { buildReportGroups } from "./build-report-groups";

export const NOW = Date.parse("2026-10-03T09:00:00.000Z");

let n = 0;
export function report(over: Partial<AdminReport> = {}): AdminReport {
  n += 1;
  return {
    id: `r${n}`,
    itemId: "u03-1-04",
    category: "audio",
    note: "",
    context: { path: "/practice", appVersion: "0.9.2" },
    createdAt: "2026-10-03T07:00:00.000Z",
    resolvedAt: null,
    reporter: { email: "sofia@example.org", inviteLabel: null },
    ...over,
  };
}

export const ITEMS = new Map<string, ItemInfo>([
  [
    "u03-1-04",
    {
      et: "Kas sa räägid eesti keelt?",
      en: "Do you speak Estonian?",
      unit: 3,
      lessonId: "u03-1",
      lessonTitle: "Yes or no: kas",
      lessonPosition: 1,
      audio: "/audio/kas.mp3",
    },
  ],
  [
    "u06-3-02",
    {
      et: "Palun üks kohv piimaga.",
      en: "One coffee with milk, please.",
      unit: 6,
      lessonId: "u06-3",
      lessonTitle: "With milk, without sugar",
      lessonPosition: 3,
      audio: null,
    },
  ],
]);

export function groupsOf(reports: AdminReport[], stats = new Map<string, never>()) {
  return buildReportGroups(reports, ITEMS, stats);
}
