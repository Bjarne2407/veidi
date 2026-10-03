import type { PracticeHour } from "@/server/admin/overview-sessions";

import { DayCell } from "../parts/day-cell";
import { hourLevel } from "./hour-level";
import { WEEKDAYS } from "./weekdays";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function hh(hour: number): string {
  return String(hour).padStart(2, "0");
}

// 7 rows (Mon to Sun) by 24 hours; the shade is the cell's share of the busiest cell.
export function HoursGrid({ hours }: { hours: PracticeHour[] }) {
  const counts = new Map(hours.map((h) => [`${h.weekday}-${h.hour}`, h.count]));
  const busiest = Math.max(0, ...hours.map((h) => h.count));
  return (
    <>
      <div
        aria-hidden="true"
        className="text-ink-3 grid grid-cols-[30px_repeat(24,minmax(0,1fr))] items-center gap-0.5 text-[11px]"
      >
        {WEEKDAYS.map((name, r) => (
          <HoursRow key={name} name={name} weekday={r + 1} counts={counts} busiest={busiest} />
        ))}
        <span />
        {HOURS.map((h) => (
          <span key={h} className="min-w-0 whitespace-nowrap">
            {h % 6 === 0 ? hh(h) : ""}
          </span>
        ))}
      </div>
      <ReaderTable counts={counts} />
    </>
  );
}

// A div carries sr-only: overflow and height don't clip a table itself.
function ReaderTable({ counts }: { counts: Map<string, number> }) {
  return (
    <div className="sr-only">
      <table>
        <caption>When people practise</caption>
        <thead>
          <tr>
            <td />
            {HOURS.map((h) => (
              <th key={h} scope="col">
                {hh(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((name, r) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {HOURS.map((h) => (
                <td key={h}>{counts.get(`${r + 1}-${h}`) ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HoursRow({
  name,
  weekday,
  counts,
  busiest,
}: {
  name: string;
  weekday: number;
  counts: Map<string, number>;
  busiest: number;
}) {
  return (
    <>
      <span>{name.slice(0, 3)}</span>
      {HOURS.map((h) => {
        const count = counts.get(`${weekday}-${h}`) ?? 0;
        return (
          <DayCell
            key={h}
            level={hourLevel(count, busiest)}
            title={`${name.slice(0, 3)} ${hh(h)}:00\n${count} ${count === 1 ? "session" : "sessions"}`}
            className="h-5 w-full"
          />
        );
      })}
    </>
  );
}
