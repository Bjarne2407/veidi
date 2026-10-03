import { FactList } from "./fact-list";
import { formatWhen } from "./format-when";
import type { ReportCardProps } from "./report-group-props";

// One report: who, when, the note as plain text and what the app knew.
export function ReportCard({
  report,
  now,
  timeZone,
}: {
  report: ReportCardProps;
  now: number;
  timeZone?: string | undefined;
}) {
  return (
    <div className="bg-paper rounded-sm p-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <b className="min-w-0 break-words">{report.who}</b>
        <time dateTime={report.createdAt} className="text-ink-3 text-xs whitespace-nowrap">
          {formatWhen(report.createdAt, now, timeZone)}
        </time>
      </div>
      {report.note === "" ? (
        <p className="text-ink-3 mt-1">No note.</p>
      ) : (
        <p className="mt-1 break-words whitespace-pre-wrap">{report.note}</p>
      )}
      <FactList
        className="mt-2"
        facts={[
          { label: "Exercise", value: report.exercise },
          { label: "Typed", value: report.typed },
          { label: "Page", value: report.page },
          { label: "Version", value: report.version },
        ]}
      />
    </div>
  );
}
