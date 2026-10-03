import type { ReportGroupProps } from "./report-group-props";

export type ReportTab = "open" | "resolved" | "all";

export const EMPTY_TEXT: Record<ReportTab, string> = {
  open: "No open reports.",
  resolved: "No resolved reports.",
  all: "No reports yet.",
};

// Groups are counted, not reports. "All" has no count in its label.
export function tabOptions(groups: readonly ReportGroupProps[]) {
  const resolved = groups.filter((g) => g.resolved).length;
  return [
    { value: "open", label: `Open ${groups.length - resolved}` },
    { value: "resolved", label: `Resolved ${resolved}` },
    { value: "all", label: "All" },
  ] as const;
}

// The groups of a tab in the order they come in; "All" puts the open ones first.
export function groupsOfTab(
  groups: readonly ReportGroupProps[],
  tab: ReportTab,
): ReportGroupProps[] {
  const open = groups.filter((g) => !g.resolved);
  const resolved = groups.filter((g) => g.resolved);
  if (tab === "open") return open;
  if (tab === "resolved") return resolved;
  return [...open, ...resolved];
}
