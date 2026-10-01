import type { AnalyticsFunnel } from "@/server/admin/analytics";

const STAGES: { label: string; key: keyof AnalyticsFunnel }[] = [
  { label: "Invited", key: "invited" },
  { label: "Started", key: "started" },
  { label: "Lesson 1 done", key: "lessonOneDone" },
  { label: "Saved", key: "saved" },
  { label: "Back next day", key: "backNextDay" },
  { label: "Active after 7 days", key: "activeAfter7Days" },
];

// Width of a bar as a whole percent of the first stage; 0 when nobody was invited.
function share(count: number, invited: number): number {
  return invited > 0 ? Math.round((count / invited) * 100) : 0;
}

export function Funnel({ funnel }: { funnel: AnalyticsFunnel }) {
  return (
    <ol className="flex flex-col gap-3">
      {STAGES.map(({ label, key }) => {
        const pct = share(funnel[key], funnel.invited);
        return (
          <li key={key} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink-2">{label}</span>
              <span className="font-semibold text-ink">
                {funnel[key]} <span className="font-normal text-ink-2">{pct}%</span>
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-paper-2" aria-hidden="true">
              <div className="h-2 rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
