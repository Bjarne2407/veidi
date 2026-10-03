import type { ReportGroup } from "../parts/group-reports";

// The three newest open groups, with only the fields the panel draws.
export function firstOpenGroups(groups: ReportGroup[]) {
  return groups
    .filter((g) => !g.resolved)
    .slice(0, 3)
    .map(({ key, itemId, count, createdAt, category, note }) => ({
      key,
      itemId,
      count,
      createdAt,
      category,
      note,
    }));
}
