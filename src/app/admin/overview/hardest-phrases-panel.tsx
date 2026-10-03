import { AdminPanel } from "../parts/admin-panel";

export interface HardPhrase {
  itemId: string;
  /** Null when the item is no longer in the content. */
  et: string | null;
  en: string | null;
  attempts: number;
  wrong: number;
}

const SHOWN = 3;

export function HardestPhrasesPanel({ rows }: { rows: HardPhrase[] }) {
  const worst = rows.slice(0, SHOWN);
  return (
    <AdminPanel title="Hardest phrases" link={{ href: "/admin/content", label: "Content" }}>
      {worst.length === 0 ? (
        <p className="text-ink-2 text-sm">
          No phrases with 5 or more attempts and a wrong answer yet.
        </p>
      ) : (
        <ul>
          {worst.map((r) => {
            const rate = Math.round((r.wrong / r.attempts) * 100);
            return (
              <li
                key={r.itemId}
                className="border-rule border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    lang={r.et === null ? undefined : "et"}
                    className="min-w-0 font-semibold break-words"
                  >
                    {r.et ?? r.itemId}
                  </span>
                  <span className="text-sm font-bold tabular-nums">{rate}%</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-ink-2 min-w-0 text-sm break-words">{r.en}</span>
                  <span className="text-ink-3 text-xs whitespace-nowrap">
                    {r.attempts} attempts
                  </span>
                </div>
                <div
                  className="bg-paper-3 rounded-pill mt-1.5 h-1.5 overflow-hidden"
                  aria-hidden="true"
                >
                  <div className="bg-wrong rounded-pill h-full" style={{ width: `${rate}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPanel>
  );
}
