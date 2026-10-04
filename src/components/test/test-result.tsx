import { cn } from "cn";

import { PhraseList } from "@/components/exercise/phrase-list";
import { Penguin } from "@/components/kit/penguin";
import { Button } from "@/components/ui/button";
import type { Item } from "@/contracts/content";
import type { UnitTestEvent } from "@/contracts/events";
import { UNIT_TEST_PASS } from "@/contracts/progress";

/** How many missed phrases the first screen holds; the title counts the rest. */
const SHOWN = 3;

/**
 * The sticky footer covers the bottom of the screen: 1px rule, pt-4 (1rem), the button (15px
 * padding twice around a 1.2 line of 1rem, 49.2px) and pb-8 (2rem), 98.2px. The first screen
 * fills the viewport minus 6rem in its min-h, so phrase 4 starts under the footer, below the fold.
 */

export interface TestResultProps {
  mode: UnitTestEvent["data"]["mode"];
  unit: number;
  passed: boolean;
  /** Right answers, an almost counting half: 17.5. */
  score: number;
  /** How many phrases were asked: 20, or all of a short unit's. */
  of: number;
  /** The phrases answered wrong, in the order asked. */
  missed: readonly Item[];
  /** A passed test-out: how many phrases of the unit are saved. */
  saved?: number;
  /** A passed gate: the unit it opened; null when the content has no next unit. */
  opens?: number | null;
  /** The second button: "Start unit {n}" after a gate, "Test out of unit {n}" after a test-out. */
  next?: { label: string; onClick: () => void } | undefined;
  /** Audio paths keyed by Estonian text, for the missed phrases. */
  audio: Readonly<Record<string, string>>;
  onHome: () => void;
}

const showScore = (score: number): string =>
  Number.isInteger(score) ? String(score) : score.toFixed(1);

function missedTitle(
  { mode, passed }: Pick<TestResultProps, "mode" | "passed">,
  k: number,
): string {
  if (!passed) return "Missed";
  if (mode === "gate") {
    if (k === 1) return "This one comes back in your reviews";
    return `These ${k === 2 ? "two" : String(k)} come back in your reviews`;
  }
  return k === 1 ? "Comes back tomorrow" : "Come back tomorrow";
}

function outPassSay(unit: number, saved: number, k: number): string {
  const back =
    k === 0
      ? ""
      : k === 1
        ? ", and the one you missed tomorrow"
        : `, and the ${String(k)} you missed tomorrow`;
  return `All ${String(saved)} phrases of unit ${String(unit)} are saved. You will see them again in about a week${back}.`;
}

function say(p: TestResultProps): string | null {
  if (p.mode === "gate") {
    if (!p.passed) {
      return "The phrases you missed come back in your reviews. You can take the test again tomorrow.";
    }
    return p.opens ? `Unit ${String(p.opens)} is open.` : null;
  }
  if (p.passed) return outPassSay(p.unit, p.saved ?? 0, p.missed.length);
  return `Nothing is saved. Unit ${String(p.unit)} starts with its first lesson, and you can test out again tomorrow.`;
}

// A failed test-out saves nothing, so it lists nothing (the mockup's OUT_FAIL).
function MissedList(props: TestResultProps) {
  if (props.mode === "out" && !props.passed) return null;
  const k = props.missed.length;
  const more = k > SHOWN ? ` (${String(k - SHOWN)} more below)` : "";
  return (
    <>
      <h2 className="text-ink-3 mt-3 mb-0 text-sm font-semibold">
        {missedTitle(props, k)}
        {more}
      </h2>
      <PhraseList items={props.missed.slice(0, SHOWN)} audio={props.audio} />
    </>
  );
}

function headingOf({ mode, unit, passed }: TestResultProps): string {
  if (!passed) return "Not yet";
  return mode === "out" ? `Unit ${String(unit)} done` : "Passed";
}

/** The missed phrases below the first screen; a failed test-out lists nothing. */
function restOf({ mode, passed, missed }: TestResultProps): readonly Item[] {
  return mode === "out" && !passed ? [] : missed.slice(SHOWN);
}

/** Round 9: what a unit test came to. It takes the summary's place after a test. */
export function TestResult(props: TestResultProps) {
  const { passed, score, of, missed, next, onHome } = props;
  const k = missed.length;
  const rest = restOf(props);
  const sayLine = say(props);
  const heading = headingOf(props);
  return (
    <main className="bg-paper text-ink mx-auto flex min-h-dvh w-full max-w-(--w-exercise) flex-col">
      <div className="flex flex-1 flex-col gap-3 px-5">
        <section
          data-testid="first-screen"
          className={cn("flex flex-col gap-3 pt-6", rest.length > 0 && "min-h-[calc(100dvh-6rem)]")}
        >
          <div className="grid justify-items-center">
            <Penguin pose={passed ? "happy" : "encourage"} size={120} className="size-30" />
          </div>
          <h1 className="mt-2 mb-0 text-center text-3xl leading-[1.05] font-extrabold tracking-[-0.02em]">
            {heading}
          </h1>
          <p className="text-ink-2 m-0 text-center text-lg">
            <b className="text-ink">
              {showScore(score)} of {String(of)}
            </b>
            {passed ? "" : `, and ${String(UNIT_TEST_PASS)} pass`}
          </p>
          {sayLine ? <p className="text-ink-2 m-0 text-center">{sayLine}</p> : null}
          {k > 0 ? <MissedList {...props} /> : null}
        </section>
        {rest.length > 0 ? (
          <section data-testid="below-the-fold">
            <PhraseList items={rest} audio={props.audio} />
          </section>
        ) : null}
      </div>
      <div className="border-rule bg-paper sticky bottom-0 mt-4 flex gap-2 border-t px-4 pt-4 pb-8">
        <Button
          variant={next ? "quiet" : "accent"}
          full={!next}
          className={next ? "" : "flex-1"}
          onClick={onHome}
        >
          Home
        </Button>
        {next ? (
          <Button variant="accent" className="flex-1" onClick={next.onClick}>
            {next.label}
          </Button>
        ) : null}
      </div>
    </main>
  );
}
