import { DISCLAIMER } from "@/components/footer/credit";
import { FooterLinks } from "@/components/footer/footer-links";
import { Penguin } from "@/components/kit/penguin";
import type { PenguinWord } from "@/components/kit/use-penguin-taps";
import { Wordmark } from "@/components/kit/wordmark";
import { Button } from "@/components/ui/button";

export interface FirstVisitProps {
  onStart: () => void;
  onHaveProgress: () => void;
  /** Makes a guest and opens the unit 1 test-out; without it the line is not shown. */
  onTestOut?: () => void;
  /** Shown just above Start, so it stays on screen on a phone. */
  error?: string | undefined;
  /** What the penguin says when tapped; without words it is not a button. */
  words?: readonly PenguinWord[];
  onPenguinTap?: (word: PenguinWord) => void;
  /** Five quick taps. */
  onFlowerDrop?: () => void;
}

function TestOutLine({ onTestOut }: { onTestOut: () => void }) {
  return (
    <p className="text-ink-2 m-0 mt-1 text-sm">
      Already know some Estonian?{" "}
      <button
        type="button"
        onClick={onTestOut}
        className="text-ink focus-visible:outline-ring min-h-11 cursor-pointer font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Test out of unit 1
      </button>
    </p>
  );
}

/** Round 5 screen 1: welcome, one main action, a quiet way back in, the disclaimer. */
export function FirstVisit({
  onStart,
  onHaveProgress,
  onTestOut,
  error,
  words,
  onPenguinTap,
  onFlowerDrop,
}: FirstVisitProps) {
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <header className="py-2 pr-3 pl-4 md:px-5 md:py-4 lg:px-6">
        <Wordmark />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-4 md:justify-center lg:max-w-230 lg:flex-row lg:items-center lg:gap-12">
        <div className="mt-5 grid justify-items-center lg:mt-0 lg:flex-1">
          <Penguin
            pose="neutral"
            alive
            size={160}
            className="size-40 md:size-55 lg:size-65"
            {...(words ? { words } : {})}
            {...(onPenguinTap ? { onTap: onPenguinTap } : {})}
            {...(onFlowerDrop ? { onFlowerDrop } : {})}
          />
          <div className="bg-paper-3 -mt-1 h-4.5 w-45 rounded-[50%] md:h-5 md:w-60 lg:h-6 lg:w-75" />
        </div>
        <div className="flex flex-1 flex-col text-center lg:text-left">
          <h1 className="mt-5 mb-0.5 text-[4rem] leading-[1.05] font-extrabold tracking-[-0.02em] md:text-[5rem] lg:mt-0">
            Tere!
          </h1>
          <p className="text-ink-2 m-0 md:text-lg md:leading-[1.45]">
            That&apos;s hello in Estonian. Veidi means &quot;a little&quot;: a few minutes a day,
            starting with your first words right now.
          </p>
          <div className="mt-auto grid gap-1 md:mt-8 lg:max-w-80">
            {error && (
              <p role="alert" className="text-wrong m-0 text-sm">
                {error}
              </p>
            )}
            <Button variant="accent" full onClick={onStart}>
              Start
            </Button>
            <Button variant="quiet" full onClick={onHaveProgress}>
              I already have progress
            </Button>
            {onTestOut && <TestOutLine onTestOut={onTestOut} />}
          </div>
          <p className="text-ink-3 m-0 mt-3 text-center text-xs">{DISCLAIMER}</p>
          <div className="mt-1">
            <FooterLinks />
          </div>
        </div>
      </main>
    </div>
  );
}
