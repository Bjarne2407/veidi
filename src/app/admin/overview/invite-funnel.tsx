import type { AnalyticsFunnel } from "@/server/admin/analytics";

import { AdminPanel } from "../parts/admin-panel";

const STAGES: { label: string; key: keyof AnalyticsFunnel }[] = [
  { label: "Invited", key: "invited" },
  { label: "Started", key: "started" },
  { label: "Lesson 1 done", key: "lessonOneDone" },
  { label: "Saved", key: "saved" },
  { label: "Back next day", key: "backNextDay" },
  { label: "Active after 7 days", key: "activeAfter7Days" },
];

// Each stage's count, a bar as a share of Invited, and from the second stage on its share of
// the stage before. A divisor of 0 gives 0% and an empty bar.
export function InviteFunnel({ funnel }: { funnel: AnalyticsFunnel }) {
  return (
    <AdminPanel title="From invite to habit">
      <ol>
        {STAGES.map(({ label, key }, i) => {
          const count = funnel[key];
          const previous = i > 0 ? funnel[STAGES[i - 1]?.key ?? "invited"] : 0;
          const ofPrevious = previous > 0 ? Math.round((count / previous) * 100) : 0;
          const barWidth = funnel.invited > 0 ? Math.min(100, (count / funnel.invited) * 100) : 0;
          return (
            <li key={key} className={i > 0 ? "mt-2.5" : undefined}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink-2">{label}</span>
                <span>
                  <b className="font-bold tabular-nums">{count}</b>
                  {i > 0 ? (
                    <span className="text-ink-3 text-xs">{` ${ofPrevious}% of the step before`}</span>
                  ) : null}
                </span>
              </div>
              <div className="bg-paper-3 mt-1.5 h-1.5 overflow-hidden rounded-pill">
                <div
                  data-testid="funnel-bar"
                  className="bg-brand h-full rounded-pill"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </AdminPanel>
  );
}
