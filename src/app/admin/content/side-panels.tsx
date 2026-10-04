import { TrackRow } from "../parts/track-row";
import { formatCount } from "./format-count";
import type { KindRowData, ModeRowData } from "./shape";

export function ModeErrors({ rows }: { rows: ModeRowData[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.mode}>
          <TrackRow
            label={r.label}
            value={r.value}
            note={`${formatCount(r.answers)} answers`}
            share={r.share}
            tone="wrong"
            emphasis="value"
          />
        </li>
      ))}
    </ul>
  );
}

export function ReportKinds({ rows }: { rows: KindRowData[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.category}>
          <TrackRow label={r.label} value={String(r.reports)} share={r.share} emphasis="value" />
        </li>
      ))}
    </ul>
  );
}
