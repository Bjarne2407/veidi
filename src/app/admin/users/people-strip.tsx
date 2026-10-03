import type { AdminDay } from "@/server/admin/users";

import { DayCell } from "../parts/day-cell";
import { dayLevel } from "../parts/day-level";
import { formatDay } from "./people-format";

/** "1 Oct: 12 min, 30 answers", or "1 Oct: nothing". */
function dayText({ day, minutes, answers }: AdminDay): string {
  const what = minutes === 0 && answers === 0 ? "nothing" : `${minutes} min, ${answers} answers`;
  return `${formatDay(day)}: ${what}`;
}

// The 30 days as cells for the eye (hover shows the text) and one sentence list for screen
// readers, so 500 rows do not carry 15,000 labelled nodes. Days before the person's first
// day are one stretch of blank space, not empty cells.
export function PeopleStrip({ days }: { days: (AdminDay | null)[] }) {
  const blank = days.filter((d) => d === null).length;
  return (
    <>
      <span aria-hidden="true" className="grid grid-flow-col justify-start gap-0.5">
        {blank > 0 ? <span className="block h-[18px]" style={{ width: blank * 10 - 2 }} /> : null}
        {days.map((d) =>
          d === null ? null : (
            <DayCell key={d.day} level={dayLevel(d.minutes)} title={dayText(d)} />
          ),
        )}
      </span>
      <span className="sr-only">
        {days
          .filter((d) => d !== null)
          .map(dayText)
          .join(". ")}
      </span>
    </>
  );
}
