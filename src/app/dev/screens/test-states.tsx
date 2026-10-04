"use client";

import { ExerciseScreen } from "@/components/exercise/exercise-screen";
import { TypingCardDemo } from "@/components/exercise/typing-card-demo";
import { FirstVisit } from "@/components/home/first-visit";
import { Home } from "@/components/home/home";
import { returningLearner } from "@/components/progress/__fixtures__/progress-fixtures";
import { ProgressPage } from "@/components/progress/progress-page";
import type { UnitView } from "@/components/progress/progress-types";
import { TestResult, type TestResultProps } from "@/components/test/test-result";
import type { Item } from "@/contracts/content";

import { TestIntro } from "../../session/test-intro";

const noop = () => undefined;

export type TestStateId =
  | "home-test"
  | "home-test-tomorrow"
  | "test-intro"
  | "test-question"
  | "result-pass"
  | "result-fail"
  | "result-out-pass"
  | "result-out-fail"
  | "progress-tests"
  | "first-visit-test-out";

export const TEST_STATES: readonly (readonly [TestStateId, string])[] = [
  ["home-test", "Home, a unit test is offered"],
  ["home-test-tomorrow", "Home, the unit test again tomorrow"],
  ["test-intro", "Unit test intro"],
  ["test-question", "Unit test, a question"],
  ["result-pass", "Unit test result, passed"],
  ["result-fail", "Unit test result, not yet"],
  ["result-out-pass", "Test-out result, passed"],
  ["result-out-fail", "Test-out result, not yet"],
  ["progress-tests", "Progress, tests and test-out"],
  ["first-visit-test-out", "First visit with the test-out line"],
];

const phrase = (n: number, et: string, en: string): Item => ({
  id: `dev-${String(n)}`,
  et,
  en,
  tags: [],
  words: [],
});

const MISSED: readonly Item[] = [
  phrase(1, "Palun", "Please"),
  phrase(2, "Aitäh", "Thank you"),
  phrase(3, "Vabandust", "Sorry"),
  phrase(4, "Head aega", "Goodbye"),
  phrase(5, "Tere hommikust", "Good morning"),
];

const result = (props: Partial<TestResultProps>) => (
  <TestResult
    mode="gate"
    unit={1}
    passed
    score={17.5}
    of={20}
    missed={MISSED}
    opens={2}
    audio={{}}
    onHome={noop}
    {...props}
  />
);

const home = (tried: boolean) => (
  <Home
    streakDays={4}
    streakPetals={4}
    lessonTitle={null}
    dueCount={12}
    hasLeftovers
    test={{ unit: 3, tried, hasNext: true }}
    onStart={noop}
    todayHref="#"
    progressHref="#"
    settingsHref="#"
  />
);

// Unit 1 with its test offered, unit 2 passed, unit 3 tried today, units 4 and 5 not started.
function progressWithTests() {
  const [one, two, three, four, five] = returningLearner.units;
  if (!one || !two || !three || !four || !five) return returningLearner;
  const units: UnitView[] = [
    { ...one, state: "active", test: { state: "offered", href: "#" } },
    { ...two, passed: true, test: { state: "passed", score: 17.5 } },
    { ...three, test: { state: "tomorrow" } },
    { ...four, state: "locked", unlockHint: "Opens after the unit 3 test", testOutHref: "#" },
    { ...five, testOutHref: "#" },
  ];
  return { ...returningLearner, units };
}

/** The unit test's screens with fixture props, for the screens page's light and dark wrappers. */
export function TestScreen({ state }: { state: TestStateId }) {
  switch (state) {
    case "home-test":
      return home(false);
    case "home-test-tomorrow":
      return home(true);
    case "test-intro":
      return (
        <TestIntro
          unit={1}
          title="Meeting people"
          mode="gate"
          hasNext
          onBack={noop}
          onStart={noop}
        />
      );
    case "test-question":
      return (
        <ExerciseScreen
          label="Unit 1 test"
          count={{ done: 7, of: 20 }}
          progress={7 / 20}
          minutes={3}
          offline={false}
          onEnd={noop}
          onReport={noop}
          className="min-h-200"
        >
          <TypingCardDemo state="typing" />
        </ExerciseScreen>
      );
    case "result-pass":
      return result({});
    case "result-fail":
      return result({ passed: false, score: 12, opens: null });
    case "result-out-pass":
      return result({
        mode: "out",
        score: 19,
        saved: 34,
        missed: MISSED.slice(0, 1),
        next: { label: "Test out of unit 2", onClick: noop },
      });
    case "result-out-fail":
      return result({ mode: "out", passed: false, score: 9, opens: null });
    case "progress-tests":
      return <ProgressPage {...progressWithTests()} />;
    case "first-visit-test-out":
      return <FirstVisit onStart={noop} onHaveProgress={noop} onTestOut={noop} />;
  }
}
