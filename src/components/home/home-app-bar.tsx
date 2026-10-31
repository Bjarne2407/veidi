import { cn } from "cn";
import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";
import { StreakBadge } from "@/components/kit/streak-badge";
import { Wordmark } from "@/components/kit/wordmark";

export interface HomeAppBarProps {
  streakDays: number;
  streakPetals: number;
  todayHref: string;
  progressHref: string;
  settingsHref: string;
}

const ICON =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const NAV =
  "text-ink-2 rounded-pill inline-flex min-h-11 items-center px-3.5 py-2 text-sm font-semibold no-underline";

/** Round 5 `.appbar` on home: nav links on desktop, icon buttons below. */
export function HomeAppBar({
  streakDays,
  streakPetals,
  todayHref,
  progressHref,
  settingsHref,
}: HomeAppBarProps) {
  return (
    <header className="py-2 pr-3 pl-4 md:px-6 md:py-4">
      <div className="mx-auto flex w-full max-w-(--w-tablet) items-center justify-between gap-3 lg:max-w-(--w-page)">
        <Wordmark />
        <div className="flex items-center gap-2">
          <nav aria-label="Main" className="hidden gap-1 lg:flex">
            <Link href={todayHref} aria-current="page" className={cn(NAV, "bg-paper-2 text-ink")}>
              Today
            </Link>
            <Link href={progressHref} className={NAV}>
              Progress
            </Link>
          </nav>
          <StreakBadge days={streakDays} petals={streakPetals} />
          <Link href={progressHref} aria-label="Progress" className={cn(ICON, "lg:hidden")}>
            <HomeIcon name="chart" />
          </Link>
          <Link href={settingsHref} aria-label="Settings" className={ICON}>
            <HomeIcon name="sliders" />
          </Link>
        </div>
      </div>
    </header>
  );
}
