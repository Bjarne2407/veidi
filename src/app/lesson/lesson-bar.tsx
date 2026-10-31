import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";

const ICON =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The lesson page's back bar (plan 51 mockup): the arrow is named "Progress", where it goes, so it
 * differs from the footer's "Back"; the title is the lesson's unit. The same at every width.
 */
export function LessonBar({ unit, progressHref }: { unit: number; progressHref: string }) {
  return (
    <header className="py-2 pr-3 pl-4 md:px-6 md:py-4">
      <div className="mx-auto flex w-full max-w-(--w-tablet) items-center gap-3">
        <Link href={progressHref} aria-label="Progress" className={ICON}>
          <HomeIcon name="back" />
        </Link>
        <p className="m-0 flex-1 text-lg font-bold">Unit {unit}</p>
      </div>
    </header>
  );
}
