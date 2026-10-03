import { AdminPanel } from "../parts/admin-panel";
import type { ReachUnit } from "../parts/lesson-reach-chart";
import { LessonReachBrowser } from "./lesson-reach-browser";

export function ReachPanel({ units }: { units: ReachUnit[] }) {
  return (
    <AdminPanel title="How far people got" link={{ href: "/admin/content", label: "Content" }}>
      <LessonReachBrowser units={units} />
      <p className="text-ink-3 mt-2 text-xs">
        People who started each lesson, units 1 to {units.at(-1)?.unit ?? 0}.
      </p>
    </AdminPanel>
  );
}
