export interface ReachUnit {
  unit: number;
  lessons: readonly { lessonId: string; title: string | null; users: number }[];
}

// One bar per lesson in content order, grouped by unit with its number underneath.
// Bar height is the share of the biggest bar; a lesson nobody started has an empty slot.
export function LessonReachChart({ units, height = 176 }: { units: ReachUnit[]; height?: number }) {
  const max = Math.max(1, ...units.flatMap((u) => u.lessons.map((l) => l.users)));
  return (
    <div role="img" aria-label="People who started each lesson" className="flex gap-1.5 md:gap-4">
      {units.map((u) => (
        <div
          key={u.unit}
          className="flex min-w-0 flex-1 flex-col"
          style={{ flexGrow: u.lessons.length }}
        >
          <div className="border-rule flex items-end border-b" style={{ height }}>
            {u.lessons.map((l, i) => (
              <div
                key={l.lessonId}
                data-lesson={l.lessonId}
                title={`Unit ${u.unit}, lesson ${i + 1}\n${l.users} people started`}
                className="flex h-full flex-1 items-end px-px md:px-[3px]"
              >
                {l.users > 0 ? (
                  <div
                    className="bg-brand w-full rounded-[2px]"
                    style={{ height: `max(2px, ${(l.users / max) * 100}%)` }}
                  />
                ) : null}
              </div>
            ))}
          </div>
          <span className="text-ink-3 pt-1 text-center text-[11px]">{u.unit}</span>
        </div>
      ))}
    </div>
  );
}
