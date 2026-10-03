import type { DailyOverview } from "@/server/admin/overview-daily";
import type { PeopleOverview } from "@/server/admin/overview-people";

import { weekdayOfDay } from "../parts/weekday-of-day";

// The last 14 values as a plain polyline, scaled to the biggest of them.
function Sparkline({ series }: { series: number[] }) {
  const last = series.slice(-14);
  const max = Math.max(...last, 0);
  const points = last
    .map((v, i) => `${(i / 13) * 76 + 2},${max > 0 ? 26 - (v / max) * 22 : 26}`)
    .join(" ");
  return (
    <svg width="80" height="28" aria-hidden="true" className="hidden lg:block">
      <polyline
        points={points}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function compare(now: number, before: DailyOverview, value: number): string {
  const weekday = weekdayOfDay(before.day);
  if (now === value) return `same as last ${weekday}`;
  return `${now > value ? "up" : "down"} from ${value} last ${weekday}`;
}

// Four tiles, two by two on a phone, each with a 14 day sparkline from the lg breakpoint up.
export function OverviewTiles({
  daily,
  people,
}: {
  daily: DailyOverview[];
  people: PeopleOverview;
}) {
  const today = daily[daily.length - 1];
  const weekAgo = daily[daily.length - 8];
  if (!today || !weekAgo) return null;
  const answers = today.right + today.wrong;
  const tiles: { label: string; value: number; line: string; series: number[] }[] = [
    {
      label: "Active today",
      value: today.people,
      line: compare(today.people, weekAgo, weekAgo.people),
      series: daily.map((d) => d.people),
    },
    {
      label: "Answers today",
      value: answers,
      line: answers > 0 ? `${Math.round((today.right / answers) * 100)}% right` : "No answers yet",
      series: daily.map((d) => d.right + d.wrong),
    },
    {
      label: "Minutes today",
      value: today.minutes,
      line: compare(today.minutes, weekAgo, weekAgo.minutes),
      series: daily.map((d) => d.minutes),
    },
    {
      label: "People",
      value: people.total,
      line: `${people.joinedThisWeek} joined this week`,
      series: people.running,
    },
  ];
  return (
    <div className="col-span-full grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className="bg-paper-2 grid min-w-0 grid-cols-[1fr_auto] items-end gap-x-2 gap-y-1 rounded-tile p-3 lg:p-4"
        >
          <dl className="contents">
            <div className="contents">
              <dt className="text-ink-2 col-span-full text-sm">{t.label}</dt>
              <dd className="text-xl leading-tight font-bold tabular-nums">{t.value}</dd>
            </div>
          </dl>
          <Sparkline series={t.series} />
          <small className="text-ink-3 col-span-full text-xs">{t.line}</small>
        </div>
      ))}
    </div>
  );
}
