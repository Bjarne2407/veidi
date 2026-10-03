import { Footer } from "@/components/footer/footer";
import { HomeAppBar } from "@/components/home/home-app-bar";
import { dueCopy, reviewLabel } from "@/components/home/home-copy";
import { WordOfTheDay, type WordOfTheDayData } from "@/components/home/word-of-the-day";
import { Penguin } from "@/components/kit/penguin";
import type { PenguinWord } from "@/components/kit/use-penguin-taps";
import { FeedbackLink } from "@/components/report/feedback-link";
import { Button } from "@/components/ui/button";

export interface HomeProps {
  streakDays: number;
  streakPetals: number;
  /** The next lesson's title when one may start now. */
  lessonTitle: string | null;
  /** Cards a review would show soon; zero hides the review start. */
  dueCount: number;
  /** A review with nothing due still has something: shows "Practice anyway" when nothing else is offered. */
  hasLeftovers: boolean;
  /** Opens a session: `/session?kind=lesson` or `/session?kind=review`. */
  onStart: (href: string) => void;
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

const LESSON_HREF = "/session?kind=lesson";
const REVIEW_HREF = "/session?kind=review";

/**
 * The starts in the mockup's four states (plan 51): the new lesson as the accent, "or", the
 * review in primary ink; one start alone is the accent; with neither, a quiet "Practice anyway"
 * when a review has leftovers.
 */
function Starts({ lessonTitle, dueCount, hasLeftovers, onStart }: HomeProps) {
  const start = (href: string) => () => {
    onStart(href);
  };
  return (
    <div className="mt-6 grid gap-3 text-center lg:mt-0">
      {lessonTitle !== null ? (
        <Button variant="accent" full onClick={start(LESSON_HREF)}>
          New lesson: {lessonTitle}
        </Button>
      ) : null}
      {lessonTitle !== null && dueCount > 0 ? (
        <p className="text-ink-3 before:bg-rule after:bg-rule mt-1 mb-0 flex items-center gap-3 text-sm before:h-px before:flex-1 before:content-[''] after:h-px after:flex-1 after:content-['']">
          or
        </p>
      ) : null}
      {dueCount > 0 ? (
        <Button
          variant={lessonTitle !== null ? "primary" : "accent"}
          full
          onClick={start(REVIEW_HREF)}
        >
          {reviewLabel(dueCount)}
        </Button>
      ) : null}
      {lessonTitle === null && dueCount === 0 && hasLeftovers ? (
        <Button variant="quiet" full onClick={start(REVIEW_HREF)}>
          Practice anyway
        </Button>
      ) : null}
    </div>
  );
}

/** Round 5 screen 2, with plan 51's starts in the right panel where the picker was. */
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
            {dueCopy(props.dueCount, props.lessonTitle !== null)}
          </p>
        </section>
        <section className="lg:bg-paper-2 flex flex-col text-center lg:rounded-lg lg:p-8 lg:text-left">
          <Starts {...props} />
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
