import { Footer } from "@/components/footer/footer";
import { HomeAppBar } from "@/components/home/home-app-bar";
import { dueCopy, startLabel } from "@/components/home/home-copy";
import { type Minutes, MinutesPicker } from "@/components/home/minutes-picker";
import { WordOfTheDay, type WordOfTheDayData } from "@/components/home/word-of-the-day";
import { Penguin } from "@/components/kit/penguin";
import type { PenguinWord } from "@/components/kit/use-penguin-taps";
import { FeedbackLink } from "@/components/report/feedback-link";
import { Button } from "@/components/ui/button";

export interface HomeProps {
  streakDays: number;
  streakPetals: number;
  dueCount: number;
  hasNewLesson: boolean;
  minutes: Minutes;
  onMinutesChange: (minutes: Minutes) => void;
  onStart: () => void;
  wordOfTheDay?: WordOfTheDayData;
  /** What the penguin says when tapped; without words it is not a button. */
  penguinWords?: readonly PenguinWord[];
  onPenguinTap?: (word: PenguinWord) => void;
  /** Five quick taps. */
  onFlowerDrop?: () => void;
  todayHref: string;
  progressHref: string;
  settingsHref: string;
}

/** Round 5 screen 2. Controlled: the caller owns and remembers `minutes`. */
export function Home(props: HomeProps) {
  const { wordOfTheDay: word } = props;
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <HomeAppBar
        streakDays={props.streakDays}
        streakPetals={props.streakPetals}
        todayHref={props.todayHref}
        progressHref={props.progressHref}
        settingsHref={props.settingsHref}
      />
      <main className="mx-auto flex w-full max-w-(--w-tablet) flex-1 flex-col px-6 pb-4 md:pt-8 lg:grid lg:max-w-(--w-page) lg:grid-cols-2 lg:content-start lg:gap-6 lg:px-8 lg:pt-12 lg:pb-6">
        <section className="lg:bg-paper-2 grid justify-items-center text-center lg:rounded-lg lg:p-8">
          <Penguin
            pose="happy"
            alive
            size={104}
            className="size-26 md:size-37.5"
            {...(props.penguinWords ? { words: props.penguinWords } : {})}
            {...(props.onPenguinTap ? { onTap: props.onPenguinTap } : {})}
            {...(props.onFlowerDrop ? { onFlowerDrop: props.onFlowerDrop } : {})}
          />
          <div className="bg-paper-3 -mt-1 h-3.5 w-37.5 rounded-[50%] md:w-47.5" />
          <h1 className="mt-4 mb-0.5 text-3xl leading-[1.05] font-extrabold tracking-[-0.02em] md:text-4xl">
            Tere tagasi!
          </h1>
          <p className="text-ink-2 m-0 md:text-lg md:leading-[1.45]">
            {dueCopy(props.dueCount, props.hasNewLesson)}
          </p>
        </section>
        <section className="lg:bg-paper-2 flex flex-col text-center lg:rounded-lg lg:p-8 lg:text-left">
          <MinutesPicker
            label="How long today?"
            value={props.minutes}
            onChange={props.onMinutesChange}
            className="lg:bg-paper"
            labelClassName="lg:text-ink lg:mt-0 lg:text-base lg:font-bold"
          />
          <Button variant="accent" full onClick={props.onStart}>
            {startLabel(props.minutes)}
          </Button>
          {word ? <WordOfTheDay {...word} /> : null}
        </section>
        <div className="flex-1 lg:hidden" />
        <div className="lg:col-span-full">
          <Footer feedback={<FeedbackLink />} />
        </div>
      </main>
    </div>
  );
}
