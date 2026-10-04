import type { ReportGroupProps } from "./report-group-props";

// The Estonian phrase is marked as such; an item id, a note line or a label is not.
export function GroupTitle({ group }: { group: Pick<ReportGroupProps, "title" | "isEstonian"> }) {
  return (
    <span lang={group.isEstonian ? "et" : undefined} className="font-semibold break-words">
      {group.title}
    </span>
  );
}
