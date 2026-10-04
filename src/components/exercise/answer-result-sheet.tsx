import { Fragment, type ReactNode } from "react";

import { FeedbackSheet } from "@/components/exercise/feedback-sheet";

/** A piece of the right answer; `wrong` pieces are marked when the answer was almost right. */
interface AnswerSegment {
  text: string;
  wrong?: boolean;
}

/** A graded typed answer. Grading happens outside; the sheet only shows it. */
export interface AnswerResult {
  state: "correct" | "almost" | "wrong";
  /** The right answer as it should be shown (the whole sentence for a gap). */
  answer: string;
  /** Only for `almost`: the answer split so the wrong letters can be marked. */
  marked?: AnswerSegment[];
  /** English shown after the answer on the correct sheet. */
  translation?: string;
}

interface AnswerResultSheetProps {
  result: AnswerResult;
  /** What the learner wrote, for the wrong sheet. */
  typed: string;
  onContinue: () => void;
}

function Marked({ segments }: { segments: AnswerSegment[] }) {
  // Keyed by where the piece starts in the answer, which is unique.
  let start = 0;
  return segments.map((s) => {
    const key = start;
    start += s.text.length;
    return (
      <Fragment key={key}>
        {s.wrong ? (
          // round-5.html: mark { border-radius: 4px } (no token for it).
          <mark className="bg-almost text-paper rounded-[4px] px-0.5">{s.text}</mark>
        ) : (
          s.text
        )}
      </Fragment>
    );
  });
}

/** The feedback sheet for typed answers, with the mockup's copy for each result. */
export function AnswerResultSheet({ result, typed, onContinue }: AnswerResultSheetProps) {
  let answer: ReactNode;
  let sub: string | undefined;
  if (result.state === "correct") {
    answer = undefined;
    sub = result.translation ? `${result.answer} ${result.translation}` : result.answer;
  } else if (result.state === "almost") {
    answer = result.marked ? <Marked segments={result.marked} /> : result.answer;
    sub = "Check the marked letters. It still counts as right.";
  } else {
    answer = result.answer;
    // "I don't know" has nothing typed.
    sub = typed === "" ? undefined : `You wrote: ${typed}`;
  }
  return <FeedbackSheet state={result.state} answer={answer} sub={sub} onContinue={onContinue} />;
}
