import { cn } from "cn";
import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";
import { StreakBadge } from "@/components/kit/streak-badge";
import { Wordmark } from "@/components/kit/wordmark";

export interface ProgressTopBarProps {
  backHref: string;
  todayHref: string;
  progressHref: string;
  /** Left out until the learner has practised once: there is no streak to show yet. */
  streak?: { days: number; petals: number };
}

const NAV =
  "text-ink-2 rounded-pill inline-flex min-h-11 items-center px-3.5 py-2 text-sm font-semibold no-underline";

/** Phone and tablet: back arrow and title. Desktop: wordmark, nav and streak badge. */
export function ProgressTopBar({ backHref, todayHref, progressHref, streak }: ProgressTopBarProps) {
  return (
    <>
      <header className="py-2 pr-3 pl-4 md:px-6 md:py-4 lg:hidden">
        <div className="mx-auto flex w-full max-w-(--w-tablet) items-center gap-3">
          <Link
            href={backHref}
            aria-label="Back"
            className="text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <HomeIcon name="back" />
          </Link>
          <h1 className="flex-1 text-left font-bold">Progress</h1>
        </div>
      </header>
      <header className="hidden px-6 py-4 lg:block">
        <div className="mx-auto flex w-full max-w-(--w-page) items-center justify-between gap-3">
          <Wordmark />
          <h1 className="sr-only">Progress</h1>
          <div className="flex items-center gap-2">
            <nav aria-label="Main" className="flex gap-1">
              <Link href={todayHref} className={NAV}>
                Today
              </Link>
              <Link
                href={progressHref}
                aria-current="page"
                className={cn(NAV, "bg-paper-2 text-ink")}
              >
                Progress
              </Link>
            </nav>
            {streak ? <StreakBadge days={streak.days} petals={streak.petals} /> : null}
          </div>
        </div>
      </header>
    </>
  );
}
