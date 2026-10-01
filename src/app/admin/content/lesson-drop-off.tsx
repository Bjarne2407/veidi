import type { LessonRowData } from "./shape";

export function LessonDropOff({ rows }: { rows: LessonRowData[] }) {
  if (rows.length === 0) return <p className="text-ink-2">No lessons started yet.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.lessonId} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ink-2">
              {r.lessonId}
              {r.title ? ` ${r.title}` : ""}
            </span>
            <span className="shrink-0 font-semibold text-ink">
              <span className="font-normal text-ink-2">Started</span> {r.users}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-paper-2" aria-hidden="true">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${r.pct}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
