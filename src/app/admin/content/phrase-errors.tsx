import Link from "next/link";

import { formatCount } from "./format-count";
import type { PhraseRowData } from "./shape";

const LINK =
  "text-ink relative font-semibold whitespace-nowrap underline before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']";

// Table from lg up; below it each row is a block: phrase and English, then lesson, attempts
// and the rate on one line, the bar, the reports link.
export function PhraseErrors({ rows }: { rows: PhraseRowData[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-ink-2 text-sm">
        No phrases with 5 or more attempts and a wrong answer yet.
      </p>
    );
  }
  return (
    <table className="block w-full lg:table">
      <thead className="sr-only lg:not-sr-only lg:table-header-group">
        <tr className="lg:table-row">
          <th className={TH}>Phrase</th>
          <th className={TH}>Lesson</th>
          <th className={`${TH} lg:text-right`}>Attempts</th>
          <th className={TH}>Wrong</th>
          <th className={`${TH} lg:text-right`}>Reports</th>
        </tr>
      </thead>
      <tbody className="block lg:table-row-group">
        {rows.map((r) => (
          <PhraseTableRow key={r.itemId} r={r} />
        ))}
      </tbody>
    </table>
  );
}

const TH = "text-ink-3 pr-3 pb-2 text-left text-xs font-semibold whitespace-nowrap";
const TD = "min-w-0 lg:border-rule lg:border-t lg:py-2 lg:pr-3 lg:align-middle lg:last:pr-0";

function PhraseTableRow({ r }: { r: PhraseRowData }) {
  return (
    <tr className="border-rule grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-2 border-t py-3 first:border-t-0 first:pt-0 lg:table-row">
      <td className={`${TD} col-span-3`}>
        <span lang={r.et === null ? undefined : "et"} className="block font-semibold break-words">
          {r.et ?? r.itemId}
        </span>
        {r.en === null ? null : (
          <span className="text-ink-2 block text-sm break-words">{r.en}</span>
        )}
      </td>
      <td className={`${TD} text-ink-2 text-sm`}>{r.lesson ?? "–"}</td>
      <td className={`${TD} whitespace-nowrap lg:text-right`}>
        {formatCount(r.attempts)}
        <span className="lg:sr-only"> attempts</span>
      </td>
      <td className={`${TD} contents lg:table-cell`}>
        <div className="contents lg:flex lg:items-center lg:gap-3">
          <span className="col-start-3 row-start-2 text-sm font-bold tabular-nums lg:w-10 lg:text-right">
            {r.rate}%
          </span>
          <div
            className="bg-paper-3 rounded-pill col-span-3 h-1.5 overflow-hidden lg:w-32"
            aria-hidden="true"
          >
            <div className="bg-wrong rounded-pill h-full" style={{ width: `${r.rate}%` }} />
          </div>
        </div>
      </td>
      <td className={`${TD} col-span-3 text-sm lg:text-right`}>
        {r.openReports > 0 ? (
          <Link href="/admin/reports" className={LINK}>
            {r.openReports} open
          </Link>
        ) : (
          <span className="text-ink-2">–</span>
        )}
      </td>
    </tr>
  );
}
