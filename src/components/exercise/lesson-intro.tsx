"use client";

import { type ReactNode, useState } from "react";

import { lessonCards, type LessonScreen } from "@/components/exercise/lesson-cards";
import { LessonFooter } from "@/components/exercise/lesson-footer";
import { LessonNote } from "@/components/exercise/lesson-note";
import { LessonProgress } from "@/components/exercise/lesson-progress";
import { PhraseList } from "@/components/exercise/phrase-list";
import { SoundPairTile } from "@/components/exercise/sound-pair-tile";
import { useClip } from "@/components/kit/use-clip";
import type { Item, Lesson } from "@/contracts/content";

interface LessonIntroProps {
  lesson: Lesson;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  /** "Practice these": moves on to the lesson's phrases as exercises (the recall step). */
  onPractise: () => void;
  /** A control for the open phrase row, next to its Slow pill (the report button). */
  renderReport?: (item: Item) => ReactNode;
  /** Shows this group of phrases alone, as one screen: "k of n" for its number among the lesson's groups. */
  group?: { items: readonly Item[]; index: number; count: number };
  /** A learned lesson read again (its page): named "Lesson", with all its phrases on the last screen. */
  revise?: boolean;
}

/** The first ancestor that scrolls (the session's div), or null when the window does. */
function scroller(node: HTMLElement): HTMLElement | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if (overflowY === "auto" || overflowY === "scroll") return el;
  }
  return null;
}

/** Ref callback on the keyed card: after a change of screen, back to the top and focus the card. */
function showFromTop(node: HTMLElement | null) {
  if (!node) return;
  const parent = scroller(node);
  if (parent) parent.scrollTo({ top: 0 });
  else window.scrollTo({ top: 0 });
  node.focus({ preventScroll: true });
}

const CARD = "outline-none";

function Pairs({
  pairs,
  audio,
}: {
  pairs: NonNullable<Extract<LessonScreen, { kind: "note" }>["pairs"]>;
  audio: Readonly<Record<string, string>>;
}) {
  const { playing, play } = useClip();
  return (
    <ul className="grid gap-2">
      {pairs.map((pair) => (
        <li key={pair.words.map((w) => w.et).join("|")} className="grid grid-cols-2 gap-2">
          {pair.words.map((word) => {
            const src = audio[word.et];
            return (
              <SoundPairTile
                key={word.et}
                et={word.et}
                en={word.en}
                playing={src !== undefined && playing?.src === src}
                onPlay={
                  src
                    ? () => {
                        play(src, "normal");
                      }
                    : undefined
                }
              />
            );
          })}
        </li>
      ))}
    </ul>
  );
}

function GroupScreen({
  lesson,
  group,
  audio,
  onPractise,
  renderReport,
}: LessonIntroProps & { group: NonNullable<LessonIntroProps["group"]> }) {
  return (
    <section aria-label="New lesson" className="flex flex-1 flex-col">
      <LessonProgress title={lesson.title} index={group.index} total={group.count} newLesson />
      <div className={`${CARD} mb-auto grid gap-5 px-4 py-6`}>
        <h1 className="text-ink px-1 text-3xl leading-[1.05] font-bold tracking-tight">
          {lesson.title}
        </h1>
        <PhraseList items={group.items} audio={audio} renderReport={renderReport} />
      </div>
      <LessonFooter
        canGoBack={false}
        isLast
        onBack={noop}
        onContinue={noop}
        onPractise={onPractise}
      />
    </section>
  );
}

const noop = () => undefined;

export function LessonIntro(props: LessonIntroProps) {
  return props.group ? <GroupScreen {...props} group={props.group} /> : <Cards {...props} />;
}

/** The new lesson's screens; read again, the last one lists all live phrases instead of the first group. */
function screensOf(lesson: Lesson, revise: boolean): LessonScreen[] {
  const screens = lessonCards(lesson);
  if (!revise) return screens;
  const live = lesson.items.filter((item) => item.removed !== true);
  return screens.map((screen) => (screen.kind === "phrases" ? { ...screen, items: live } : screen));
}

function Cards({ lesson, audio, onPractise, renderReport, revise = false }: LessonIntroProps) {
  const screens = screensOf(lesson, revise);
  const name = revise ? "Lesson" : "New lesson";
  const [index, setIndex] = useState(0);
  // A ref callback also runs on the first mount, so it is passed only after a change of screen.
  const [moved, setMoved] = useState(false);
  const screen = screens[index];
  const go = (to: number) => {
    setIndex(to);
    setMoved(true);
  };
  const ref = moved ? showFromTop : undefined;

  return (
    <section aria-label={name} className="flex flex-1 flex-col">
      <LessonProgress title={lesson.title} index={index} total={screens.length} name={name} />
      {screen?.kind === "note" ? (
        <div key={index} ref={ref} tabIndex={-1} className={`${CARD} my-auto grid gap-5 px-5 py-6`}>
          {index === 0 ? (
            <h1 className="text-ink text-3xl leading-[1.05] font-bold tracking-tight">
              {lesson.title}
            </h1>
          ) : null}
          <LessonNote
            html={screen.html}
            lone={index > 0 && !screen.pairs && !screen.html.includes("<table>")}
          />
          {screen.pairs ? <Pairs pairs={screen.pairs} audio={audio} /> : null}
        </div>
      ) : (
        <div key={index} ref={ref} tabIndex={-1} className={`${CARD} mb-auto px-4 py-6`}>
          <PhraseList items={screen?.items ?? []} audio={audio} renderReport={renderReport} />
        </div>
      )}
      <LessonFooter
        canGoBack={index > 0}
        isLast={index === screens.length - 1}
        onBack={() => {
          go(index - 1);
        }}
        onContinue={() => {
          go(index + 1);
        }}
        onPractise={onPractise}
      />
    </section>
  );
}
