import Link from "next/link";

import { CreditAndDisclaimer } from "@/components/footer/credit-and-disclaimer";
import { ProgressStats } from "@/components/progress/progress-stats";
import { ProgressTopBar } from "@/components/progress/progress-top-bar";
import type {
  ProgressHrefs,
  StreakView,
  UnitView,
  WeakSkill,
} from "@/components/progress/progress-types";
import { StreakPanel } from "@/components/progress/streak-panel";
import { UnitRow } from "@/components/progress/unit-row";
import { WeakSkills } from "@/components/progress/weak-skills";
import { FeedbackLink } from "@/components/report/feedback-link";

export interface ProgressPageProps extends ProgressHrefs {
  streak: StreakView;
  phrasesLearned: number;
  unitsDone: number;
  minutesThisWeek: number;
  weakSkills: readonly WeakSkill[];
  units: readonly UnitView[];
}

const FOOTER_LINK =
  "text-ink-3 decoration-rule inline-flex min-h-11 items-center p-1 text-xs underline underline-offset-3 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Round 5 screen 11 and its day-one empty state, the unit list as round 8 draws it. */
export function ProgressPage(props: ProgressPageProps) {
  const { streak } = props;
  // The active unit opens at first; with more than one active, the first of them.
  const openUnit = props.units.find((u) => u.state === "active")?.number;
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <ProgressTopBar
        backHref={props.backHref}
        todayHref={props.todayHref}
        progressHref={props.progressHref}
        {...(streak.longest > 0
          ? { streak: { days: streak.days, petals: streak.petalsThisWeek } }
          : {})}
      />
      <main className="mx-auto grid w-full max-w-(--w-tablet) gap-4 px-4 pt-2 pb-6 lg:max-w-(--w-page) lg:grid-cols-2 lg:items-start lg:gap-6 lg:px-8 lg:pt-4 lg:pb-8">
        <div className="grid content-start gap-4">
          <StreakPanel streak={streak} />
          <ProgressStats
            phrasesLearned={props.phrasesLearned}
            unitsDone={props.unitsDone}
            minutesThisWeek={props.minutesThisWeek}
          />
          <WeakSkills skills={props.weakSkills} />
        </div>
        <div className="grid content-start gap-4">
          <h2 className="mt-2 mb-0 text-left text-base font-bold">Units</h2>
          <ul aria-label="Units" className="m-0 grid list-none gap-2 p-0">
            {props.units.map((u) => (
              <UnitRow key={u.number} unit={u} openAtFirst={u.number === openUnit} />
            ))}
          </ul>
        </div>
        <footer className="grid gap-2 lg:col-span-full">
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-3.5 pt-3">
            <FeedbackLink />
            <Link href={props.privacyHref} className={FOOTER_LINK}>
              Privacy
            </Link>
            <Link href={props.deleteHref} className={FOOTER_LINK}>
              Delete my data
            </Link>
          </nav>
          <p className="text-ink-3 m-0 text-center text-xs">
            <CreditAndDisclaimer />
          </p>
        </footer>
      </main>
    </div>
  );
}
