import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { ClozeCardDemo } from "@/components/exercise/cloze-card-demo";
import { DialogueCardDemo } from "@/components/exercise/dialogue-card-demo";
import { DialogueLine } from "@/components/exercise/dialogue-line";
import { DictationCardDemo } from "@/components/exercise/dictation-card-demo";
import { ExerciseScreenDemo } from "@/components/exercise/exercise-screen-demo";
import { LeaveSessionSheetDemo } from "@/components/exercise/leave-session-sheet-demo";
import { LessonIntroDemo } from "@/components/exercise/lesson-intro-demo";
import { ListeningOffSheetDemo } from "@/components/exercise/listening-off-sheet-demo";
import { SoundDrillCardDemo } from "@/components/exercise/sound-drill-card-demo";
import { TypingCardDemo } from "@/components/exercise/typing-card-demo";
import { WordTilesCardDemo } from "@/components/exercise/word-tiles-card-demo";
import { returningLearner } from "@/components/progress/__fixtures__/progress-fixtures";
import { ProgressPage } from "@/components/progress/progress-page";
import { env } from "@/server/env";

import { CanNowSayDemo } from "../../session/can-now-say-demo";
import { HomeScreens } from "./home";
import { SettingsListeningOff } from "./settings-listening-off";
import { TEST_STATES } from "./test-state-ids";
import { TestScreen } from "./test-states";

export const metadata: Metadata = {
  title: "Screens",
  robots: { index: false, follow: false },
};

const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/** One screen state, shown in a light and a dark wrapper at phone width. */
function ScreenState({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode | ((theme: Theme) => ReactNode);
}) {
  return (
    <section aria-labelledby={id} data-screen={id}>
      <h2 id={id} className="text-ink px-4 pt-4 text-xl font-bold">
        {title}
      </h2>
      <div className="grid gap-0 md:grid-cols-2">
        {THEMES.map((theme) => (
          <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
            <h3 className="mb-3 font-semibold capitalize">{theme}</h3>
            <div className="mx-auto max-w-93.75">
              {typeof children === "function" ? children(theme) : children}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Later steps add their screens here.
function LessonIntroStates() {
  return (
    <>
      <ScreenState id="lesson-intro" title="Lesson intro">
        <LessonIntroDemo />
      </ScreenState>
      <ScreenState id="lesson-intro-no-sound" title="Lesson intro, no sound note">
        <LessonIntroDemo withSound={false} />
      </ScreenState>
      <ScreenState id="lesson-intro-cards" title="Lesson intro, a run of cards">
        <LessonIntroDemo fixture="cards" />
      </ScreenState>
      <ScreenState id="lesson-intro-wide-table" title="Lesson intro, a six-cell table">
        <LessonIntroDemo fixture="wide-table" />
      </ScreenState>
      <ScreenState id="lesson-group" title="Lesson intro, the second of three groups">
        <LessonIntroDemo fixture="eleven" group={1} />
      </ScreenState>
      <ScreenState id="can-now-say" title="You can now say">
        <CanNowSayDemo />
      </ScreenState>
    </>
  );
}

function LessonOrReviewStates() {
  return (
    <>
      <ScreenState id="home-both" title="Home, a new lesson or a review">
        <HomeScreens state="home-both" />
      </ScreenState>
      <ScreenState id="home-review" title="Home, only a review">
        <HomeScreens state="home-review" />
      </ScreenState>
      <ScreenState id="home-lesson" title="Home, only a new lesson">
        <HomeScreens state="home-lesson" />
      </ScreenState>
      <ScreenState id="home-done" title="Home, all done for today">
        <HomeScreens state="home-done" />
      </ScreenState>
      <ScreenState id="progress-lessons" title="Progress, a unit open to its lessons">
        <ProgressPage {...returningLearner} />
      </ScreenState>
      <ScreenState id="lesson-page" title="Lesson page, a learned lesson">
        <HomeScreens state="lesson-page" />
      </ScreenState>
    </>
  );
}

function WordTilesStates() {
  return (
    <>
      <ScreenState id="word-tiles-empty" title="Word tiles, empty">
        <ExerciseScreenDemo progress={0.34}>
          <WordTilesCardDemo />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="word-tiles-building" title="Word tiles, partly built">
        <ExerciseScreenDemo progress={0.34}>
          <WordTilesCardDemo placed={[2, 5]} />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="word-tiles-correct" title="Word tiles, right">
        <ExerciseScreenDemo progress={0.34}>
          <WordTilesCardDemo placed={[2, 5, 0, 3]} state="correct" />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="word-tiles-wrong" title="Word tiles, wrong">
        <ExerciseScreenDemo progress={0.34}>
          <WordTilesCardDemo placed={[2, 1, 0, 3]} state="wrong" />
        </ExerciseScreenDemo>
      </ScreenState>
    </>
  );
}

const TYPING_STATES = [
  ["empty", "Typing card, empty"],
  ["typing", "Typing card, typing"],
  ["correct", "Typing card, right"],
  ["almost", "Typing card, almost"],
  ["wrong", "Typing card, wrong"],
] as const;

function TypingStates() {
  return TYPING_STATES.map(([state, title]) => (
    <ScreenState key={state} id={`typing-${state}`} title={title}>
      <ExerciseScreenDemo progress={0.42}>
        <TypingCardDemo state={state} />
      </ExerciseScreenDemo>
    </ScreenState>
  ));
}

const GAP_STATES = [
  ["empty", "empty"],
  ["typing", "typing"],
  ["correct", "right"],
  ["almost", "almost"],
  ["wrong", "wrong"],
] as const;

function ClozeAndDictationStates() {
  return (
    <>
      {GAP_STATES.map(([state, title]) => (
        <ScreenState key={`cloze-${state}`} id={`cloze-${state}`} title={`Fill the gap, ${title}`}>
          <ExerciseScreenDemo progress={0.5}>
            <ClozeCardDemo state={state} />
          </ExerciseScreenDemo>
        </ScreenState>
      ))}
      {GAP_STATES.map(([state, title]) => (
        <ScreenState
          key={`dictation-${state}`}
          id={`dictation-${state}`}
          title={`Dictation, ${title}`}
        >
          <ExerciseScreenDemo progress={0.58}>
            <DictationCardDemo state={state} />
          </ExerciseScreenDemo>
        </ScreenState>
      ))}
    </>
  );
}

function SoundDrillStates() {
  return (
    <>
      <ScreenState id="sound-drill-before" title="Sound drill, before the pick">
        <ExerciseScreenDemo progress={0.66}>
          <SoundDrillCardDemo />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="sound-drill-right" title="Sound drill, right pick">
        <ExerciseScreenDemo progress={0.66}>
          <SoundDrillCardDemo picked={1} />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="sound-drill-wrong" title="Sound drill, wrong pick">
        <ExerciseScreenDemo progress={0.66}>
          <SoundDrillCardDemo picked={0} />
        </ExerciseScreenDemo>
      </ScreenState>
    </>
  );
}

function DialogueStates() {
  return (
    <>
      <ScreenState id="dialogue" title="Dialogue">
        <DialogueCardDemo />
      </ScreenState>
      <ScreenState id="dialogue-no-english" title="Dialogue, English hidden">
        <DialogueCardDemo initialShowEnglish={false} />
      </ScreenState>
      <ScreenState id="dialogue-speaking" title="Dialogue line, being played">
        <ul className="grid gap-2.5">
          <DialogueLine
            who="Mari"
            et="Tere! Mida sa soovid?"
            en="Hi! What would you like?"
            mine={false}
            speaking
            showEnglish
          />
          <DialogueLine
            who="You"
            et="Üks kohv, palun."
            en="A coffee, please."
            mine
            speaking={false}
            showEnglish
          />
        </ul>
      </ScreenState>
    </>
  );
}

function TopBarStates() {
  return (
    <>
      <ScreenState id="top-bar" title="Exercise top bar, 3 of 7 petals">
        <ExerciseScreenDemo progress={3 / 7} />
      </ScreenState>
      <ScreenState id="top-bar-offline" title="Exercise top bar, offline">
        <ExerciseScreenDemo progress={0.46} offline />
      </ScreenState>
    </>
  );
}

function ListeningOffStates() {
  return (
    <>
      <ScreenState id="card-dont-know" title="Dictation with its links under Check">
        <ExerciseScreenDemo progress={0.58}>
          <DictationCardDemo state="empty" links />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="card-dont-know-answer" title="After I don't know">
        <ExerciseScreenDemo progress={0.42}>
          <TypingCardDemo state="dont-know" />
        </ExerciseScreenDemo>
      </ScreenState>
      <ScreenState id="listening-off-sheet" title="Listening is off (open it with the button)">
        <ListeningOffSheetDemo />
      </ScreenState>
      <ScreenState id="settings-listening-off" title="Settings, Listening exercises off">
        <SettingsListeningOff />
      </ScreenState>
    </>
  );
}

function LeaveSessionStates() {
  return (
    <ScreenState id="leave-session" title="Leave-session sheet (open it with the button)">
      {(theme) => <LeaveSessionSheetDemo theme={theme} />}
    </ScreenState>
  );
}

function UnitTestStates() {
  return TEST_STATES.map(([state, title]) => (
    <ScreenState key={state} id={state} title={title}>
      <TestScreen state={state} />
    </ScreenState>
  ));
}

export default async function ScreensPage() {
  await connection();
  if (env.DEPLOY_ENV === "production") notFound();

  return (
    <main>
      <h1 className="sr-only">Screens</h1>
      <LessonIntroStates />
      <LessonOrReviewStates />
      <WordTilesStates />
      <TypingStates />
      <ClozeAndDictationStates />
      <SoundDrillStates />
      <DialogueStates />
      <TopBarStates />
      <LeaveSessionStates />
      <ListeningOffStates />
      <UnitTestStates />
    </main>
  );
}
