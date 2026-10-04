import { cn } from "cn";

// A label and a value over a thin bar filled to a share between 0 and 1.
export function TrackRow({
  label,
  value,
  note,
  share,
  tone = "brand",
  emphasis = "label",
}: {
  label: string;
  value: string;
  /** Smaller, lighter text after the value. */
  note?: string;
  share: number;
  tone?: "brand" | "wrong";
  /** Which text is bold: the label (default) or the value, with the label muted. */
  emphasis?: "label" | "value";
}) {
  const valueBold = emphasis === "value";
  const pct = Math.min(100, Math.max(0, share * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={cn("min-w-0 break-words", valueBold ? "text-ink-2" : "font-semibold")}>
          {label}
        </span>
        <span
          className={cn("whitespace-nowrap", valueBold ? "font-bold tabular-nums" : "text-ink-2")}
        >
          {value}
          {note === undefined ? null : (
            <span className="text-ink-3 text-xs font-normal normal-nums"> {note}</span>
          )}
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
