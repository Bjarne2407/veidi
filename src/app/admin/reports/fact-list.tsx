import type { ReactNode } from "react";

// Label and value pairs as a definition list; a fact without a value is left out, and so is
// the list when no fact has one. Buttons never go inside (axe definition-list).
export function FactList({
  facts,
  className,
}: {
  facts: readonly { label: string; value: ReactNode }[];
  className?: string;
}) {
  const shown = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== "");
  if (shown.length === 0) return null;
  return (
    <dl
      className={`grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm ${className ?? ""}`}
    >
      {shown.map((f) => (
        <div key={f.label} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-ink-3">{f.label}</dt>
          <dd className="min-w-0 break-words">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
