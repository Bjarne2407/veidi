import type { PhraseRowData } from "./shape";

export function PhraseErrors({ rows }: { rows: PhraseRowData[] }) {
  if (rows.length === 0) {
    return <p className="text-ink-2">No phrases with 5 or more attempts and a wrong answer yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.itemId} className="min-w-0 rounded-lg bg-paper-2 px-4 py-3">
          <p lang="et" className="font-semibold break-words text-ink">
            {r.phrase}
          </p>
          <dl className="mt-1 grid grid-cols-3 gap-x-3">
            <Stat label="Attempts" value={String(r.attempts)} />
            <Stat label="Wrong" value={String(r.wrong)} />
            <Stat label="Error rate" value={`${r.rate}%`} />
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}
