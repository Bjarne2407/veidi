import { cn } from "cn";

// A label and a value over a thin bar filled to a share between 0 and 1.
export function TrackRow({
  label,
  value,
  note,
  share,
  tone = "brand",
}: {
  label: string;
  value: string;
  /** Smaller, lighter text after the value. */
  note?: string;
  share: number;
  tone?: "brand" | "wrong";
}) {
  const pct = Math.min(100, Math.max(0, share * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 font-semibold break-words">{label}</span>
        <span className="text-ink-2 whitespace-nowrap">
          {value}
          {note === undefined ? null : <span className="text-ink-3 text-xs"> {note}</span>}
        </span>
      </div>
      <div className="bg-paper-3 mt-1.5 h-1.5 overflow-hidden rounded-pill">
        <div
          data-tone={tone}
          className={cn("h-full rounded-pill", tone === "wrong" ? "bg-wrong" : "bg-brand")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
