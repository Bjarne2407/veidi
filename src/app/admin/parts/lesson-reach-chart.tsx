import { cn } from "cn";

export interface ReachUnit {
  unit: number;
  lessons: readonly { lessonId: string; title: string | null; users: number }[];
}

// One bar per lesson in content order, grouped by unit with its number underneath.
// Bar height is the share of the biggest bar; a lesson nobody started has an empty slot.
// `spaced` thins the bars and widens the unit gaps. `unitWord` puts "Unit " before each group's number from the sm breakpoint up.
export function LessonReachChart({
  units,
  height = 176,
  unitWord = false,
  spaced = false,
}: {
  units: ReachUnit[];
  height?: number;
  unitWord?: boolean;
  /** Wider gaps between units and between bars, as on the content page. */
  spaced?: boolean;
}) {
  const max = Math.max(1, ...units.flatMap((u) => u.lessons.map((l) => l.users)));
  return (
    <div>
      <div aria-hidden="true" className={cn("flex", spaced ? "gap-1.5 lg:gap-4" : "gap-1.5")}>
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
                  className={cn(
                    "flex h-full flex-1 items-end",
                    spaced ? "px-px lg:px-[3px]" : "px-px",
                  )}
                >
                  {l.users > 0 ? (
                    <div
                      className="bg-brand w-full min-w-px rounded-[2px]"
                      style={{ height: `max(2px, ${(l.users / max) * 100}%)` }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
            <span className="text-ink-3 pt-1 text-center text-[11px]">
              {unitWord ? <span className="max-sm:hidden">Unit </span> : null}
              {u.unit}
            </span>
          </div>
        ))}
      </div>
      <ReachTable units={units} />
    </div>
  );
}

function ReachTable({ units }: { units: ReachUnit[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>People who started each lesson</caption>
        <thead>
          <tr>
            <th scope="col">Unit</th>
            <th scope="col">Lesson</th>
            <th scope="col">People</th>
          </tr>
        </thead>
        <tbody>
          {units.flatMap((u) =>
            u.lessons.map((l, i) => (
              <tr key={l.lessonId}>
                <td>{u.unit}</td>
                <td>{i + 1}</td>
                <td>{l.users}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}
