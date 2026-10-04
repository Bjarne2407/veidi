import type { SortDir } from "./people-sort";

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

// A column header that sorts. The button's hit area grows to 44 px; the header stays as drawn.
export function SortHeader({
  label,
  dir,
  isRight,
  onSort,
}: {
  label: string;
  /** The direction when this column is the sorted one; null otherwise. */
  dir: SortDir | null;
  isRight: boolean;
  onSort: () => void;
}) {
  return (
    <th
      aria-sort={dir === null ? undefined : ARIA_SORT[dir]}
      className={`pr-3 pb-2 text-xs font-semibold whitespace-nowrap last:pr-0 ${isRight ? "text-right" : "text-left"} ${dir === null ? "text-ink-3" : "text-ink"}`}
    >
      <button
        type="button"
        onClick={onSort}
        className="relative font-semibold before:absolute before:-inset-x-1 before:-inset-y-3.5 before:content-['']"
      >
        {label}
        {dir === null ? null : <span aria-hidden="true">{dir === "desc" ? " ↓" : " ↑"}</span>}
      </button>
    </th>
  );
}
