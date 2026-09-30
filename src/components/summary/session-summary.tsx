"use client";

import type { Ref } from "react";

import { Penguin } from "@/components/kit/penguin";
import { useReducedMotion } from "@/components/kit/use-reduced-motion";
import { Wordmark } from "@/components/kit/wordmark";
import type { FlightRect } from "@/components/summary/bud-flight";
import { BudFlyer } from "@/components/summary/bud-flyer";
import { SummaryStat } from "@/components/summary/summary-stat";
import { SummaryStreak } from "@/components/summary/summary-streak";
import { useBudFlight } from "@/components/summary/use-bud-flight";
import { Button } from "@/components/ui/button";

export interface SessionSummaryProps {
  streakDays: number;
  /** Petals filled this week, 1 to 7, today's included. */
  petalsThisWeek: number;
  minutes: number;
  reviews: number;
  newPhrases: number;
  onDone: () => void;
  onKeepGoing: () => void;
  /** Wrapper around the streak flower, for the bud flight later. */
  streakFlowerRef?: Ref<HTMLSpanElement>;
  /** The meter bud's rect, captured before navigating. Without it there is no flight. */
  flightFrom?: FlightRect;
  /** Fires once when the bud lands, or at once under reduced motion. */
  onLand?: () => void;
}

/** Round 5 screen 10. Today's petal blooms and the numbers count up once on open. */
export function SessionSummary(props: SessionSummaryProps) {
  const petals = Math.min(7, Math.max(1, Math.round(props.petalsThisWeek)));
  const reduced = useReducedMotion();
  const { landed, flying, flyerRef, flowerRef } = useBudFlight({
    flightFrom: props.flightFrom,
    onLand: props.onLand,
  });
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      {flying && props.flightFrom ? <BudFlyer ref={flyerRef} from={props.flightFrom} /> : null}
      <header className="hidden px-6 py-4 md:block">
        <div className="mx-auto w-full max-w-(--w-tablet) lg:max-w-(--w-page)">
          <Wordmark />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-(--w-tablet) flex-1 flex-col gap-4 p-4 md:justify-center lg:grid lg:max-w-(--w-page) lg:grid-cols-2 lg:content-center lg:gap-6 lg:p-8">
        <section className="bg-paper-2 grid justify-items-center rounded-lg px-4 pt-6 pb-4 text-center lg:px-6 lg:py-12">
          <Penguin pose="asleep" size={120} className="size-30 md:size-40 lg:size-45" />
          <div className="bg-paper-3 -mt-2.5 h-3.5 w-37.5 rounded-[50%]" />
          <h1 className="mt-4 mb-0.5 text-3xl leading-[1.05] font-extrabold tracking-[-0.02em] md:text-4xl">
            Homseni!
          </h1>
          <p className="text-ink-2 m-0 md:text-lg md:leading-[1.45]">
            Until tomorrow. That&apos;s today done.
          </p>
        </section>
        <div className="flex flex-1 flex-col gap-4 text-center lg:justify-center">
          <SummaryStreak
            streakDays={props.streakDays}
            petalsThisWeek={petals}
            aimRef={flowerRef}
            {...(props.streakFlowerRef ? { flowerRef: props.streakFlowerRef } : {})}
            {...(props.flightFrom ? { flight: { landed, pop: landed && !reduced } } : {})}
          />
          <div className="border-paper-2 grid grid-cols-3 rounded-md border-2">
            <SummaryStat value={props.minutes} label="minutes" />
            <SummaryStat value={props.reviews} label="reviews" />
            <SummaryStat value={props.newPhrases} label="new phrases" />
          </div>
          <div className="mt-auto grid gap-1 md:mt-4">
            <Button variant="primary" full onClick={props.onDone}>
              Done
            </Button>
            <Button variant="quiet" full onClick={props.onKeepGoing}>
              Veidi veel? Keep going
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
