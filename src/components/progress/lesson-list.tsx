import { cn } from "cn";
import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";
import type { LessonView } from "@/components/progress/progress-types";

const ROW =
  "flex min-h-12 items-center gap-2.5 rounded-tile px-2 py-1 no-underline " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const MARK = "grid size-5.5 flex-none place-items-center rounded-pill";

/**
 * A unit's lessons (round 8): a learned one links to its page with a filled
 * check; the others are greyed with an empty circle, a dimmed link with no
 * tab stop.
 */
export function LessonList({
  id,
  unit,
  lessons,
  hidden,
}: {
  id: string;
  /** The unit's number, for the list's name. */
  unit: number;
  lessons: readonly LessonView[];
  hidden: boolean;
}) {
  return (
    <ul
      id={id}
      hidden={hidden}
      aria-label={`Lessons of unit ${String(unit)}`}
      className="m-0 grid list-none gap-0.5 p-0 pr-2 pb-2 pl-15"
    >
      {lessons.map((l) => (
        <li key={l.id}>
          {l.learned ? (
            <Link href={`/lesson/${l.id}`} className={cn(ROW, "text-ink hover:bg-paper")}>
              <span className={cn(MARK, "bg-brand text-brand-ink")}>
                <HomeIcon name="check" className="size-3.5" />
              </span>
              <span className="flex-1 font-medium">{l.title}</span>
              <HomeIcon name="chev" className="text-ink-3 size-4.5 flex-none" />
            </Link>
          ) : (
            <span role="link" aria-disabled="true" className={cn(ROW, "text-ink-3")}>
              <span className={cn(MARK, "border-rule border-2")} />
              <span className="flex-1 font-medium">{l.title}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
