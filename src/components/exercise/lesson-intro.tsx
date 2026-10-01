import type { ReactNode } from "react";

import { PhraseRow } from "@/components/exercise/phrase-row";
import { TrustedHtml } from "@/components/exercise/trusted-html";
import { AudioButton } from "@/components/kit/audio-button";
import { Button } from "@/components/ui/button";
import type { Item, Lesson } from "@/contracts/content";

interface LessonIntroProps {
  lesson: Lesson;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  /** "Practice these": moves on to the lesson's phrases as exercises (the recall step). */
  onPractise: () => void;
  /** A control for each phrase row, next to its audio button (the report flag). */
  renderReport?: (item: Item) => ReactNode;
}

// The grammar note is trusted HTML from content/. Its markup is styled from here.
const NOTE =
  "text-ink-2 grid gap-3 [&_.arrow]:text-brand [&_.arrow]:text-lg [&_.arrow]:leading-none " +
  "[&_.chip]:bg-brand [&_.chip]:text-brand-ink [&_.chip]:rounded-sm [&_.chip]:px-2 [&_.chip]:py-0.5 " +
  "[&_.et]:text-ink [&_.et]:text-lg [&_.et]:leading-snug [&_.et]:font-semibold md:[&_.et]:text-xl [&_b]:text-ink [&_p]:m-0";

// Tables in the grammar note: left-aligned cells, a letter-wide first column, 8 px between rows.
const NOTE_TABLE =
  "[&_table]:w-full [&_td]:text-left [&_td]:align-top [&_td]:py-1 " +
  "[&_td:not(:last-child)]:pr-3 [&_td:first-child]:min-w-8";

export function LessonIntro({ lesson, audio, onPractise, renderReport }: LessonIntroProps) {
  const { sound } = lesson;
  return (
    <div className="mx-auto flex w-full max-w-(--w-tablet) flex-col gap-4 px-4 pt-2 pb-6 lg:max-w-(--w-page)">
      <header className="text-center lg:text-left">
        <p className="text-ink-3 text-sm">New lesson</p>
        <h1 className="text-2xl leading-[1.1] font-bold tracking-tight md:text-3xl">
          {lesson.title}
        </h1>
      </header>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4 lg:sticky lg:top-0">
          <TrustedHtml
            role="region"
            aria-label="Grammar"
            html={lesson.grammar}
            className={`bg-brand-soft rounded-lg px-4 py-5 text-center ${NOTE} ${NOTE_TABLE}`}
          />
          {sound ? (
            <section aria-label="Sound" className="bg-paper-2 grid gap-3 rounded-lg px-4 py-5">
              <TrustedHtml html={sound.note} className={`text-center ${NOTE}`} />
              {sound.pairs?.map((pair) => (
                <ul key={pair.words.map((w) => w.et).join("|")} className="grid grid-cols-2 gap-2">
                  {pair.words.map((word) => {
                    const src = audio[word.et];
                    return (
                      <li key={word.et} className="grid justify-items-center gap-1">
                        <span className="text-lg font-semibold md:text-xl">{word.et}</span>
                        <span className="text-ink-2 text-sm">{word.en}</span>
                        {src ? <AudioButton src={src} /> : null}
                      </li>
                    );
                  })}
                </ul>
              ))}
            </section>
          ) : null}
        </div>
        <ul aria-label="Phrases" className="grid gap-2">
          {lesson.items.map((item) => (
            <PhraseRow
              key={item.id}
              et={item.et}
              en={item.en}
              audioSrc={audio[item.et]}
              report={renderReport?.(item)}
            />
          ))}
        </ul>
      </div>
      <div className="pt-2 lg:self-end">
        <Button variant="accent" full onClick={onPractise} className="lg:w-auto">
          Practice these
        </Button>
      </div>
    </div>
  );
}
