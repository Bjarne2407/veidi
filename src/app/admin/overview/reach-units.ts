import type { LessonStarts } from "@/server/admin/content-quality";

import type { ReachUnit } from "../parts/lesson-reach-chart";

export interface ReachContentUnit {
  unit: number;
  lessons: readonly { id: string; title?: string }[];
}

// Every lesson of every unit in content order, 0 where nobody started it.
// Ids that are not in the content are ignored.
export function reachUnits(
  units: readonly ReachContentUnit[],
  starts: LessonStarts[],
): ReachUnit[] {
  const counts = new Map(starts.map((s) => [s.lessonId, s.users]));
  return units.map((u) => ({
    unit: u.unit,
    lessons: u.lessons.map((l) => ({
      lessonId: l.id,
      title: l.title ?? null,
      users: counts.get(l.id) ?? 0,
    })),
  }));
}
