import type { PracticeHour } from "@/server/admin/overview-sessions";

import { AdminPanel } from "../parts/admin-panel";
import { HoursGridLoader } from "./hours-grid-loader";
import { WEEKDAYS } from "./weekdays";

// The busiest cell; on a tie the earliest weekday, then the earliest hour.
function busiestCell(hours: PracticeHour[]): PracticeHour | null {
  let best: PracticeHour | null = null;
  for (const h of hours) {
    if (h.count <= 0) continue;
    const better =
      !best ||
      h.count > best.count ||
      (h.count === best.count &&
        (h.weekday < best.weekday || (h.weekday === best.weekday && h.hour < best.hour)));
    if (better) best = h;
  }
  return best;
}

export function PracticeHours({ hours }: { hours: PracticeHour[] }) {
  const busiest = busiestCell(hours);
  return (
    <AdminPanel
      title="When people practise"
      aside={<span className="text-ink-3 text-xs whitespace-nowrap">local time</span>}
    >
      <HoursGridLoader hours={hours} />
      {busiest ? (
        <p className="text-ink-3 mt-2.5 text-xs">
          {`Busiest: ${WEEKDAYS[busiest.weekday - 1] ?? ""} around ${String(busiest.hour).padStart(2, "0")}:00.`}
        </p>
      ) : null}
    </AdminPanel>
  );
}
