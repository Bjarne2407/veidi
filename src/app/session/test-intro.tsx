import { HomeIcon } from "@/components/home/home-icon";
import { Button } from "@/components/ui/button";
import type { UnitTestEvent } from "@/contracts/events";
import { UNIT_TEST_PASS, UNIT_TEST_SIZE } from "@/contracts/progress";

type Mode = UnitTestEvent["data"]["mode"];

/** Where the learner came from, for the back icon; absent is home. */
export type TestIntroFrom = "progress";

/** The intro of a unit's test: `/session?kind=test&unit={n}&mode=gate|out&intro=1`, plus `&from=progress`. */
export function testIntroHref(unit: number, mode: Mode, from?: TestIntroFrom): string {
  const base = `/session?kind=test&unit=${String(unit)}&mode=${mode}&intro=1`;
  return from ? `${base}&from=${from}` : base;
}

interface TestIntroProps {
  unit: number;
  title: string;
  mode: Mode;
  /** Whether the content has a unit after this one, for "to open unit {n+1}". */
  hasNext: boolean;
  from?: TestIntroFrom | undefined;
  onBack: () => void;
  onStart: () => void;
}

function Text({ unit, mode, hasNext }: Pick<TestIntroProps, "unit" | "mode" | "hasNext">) {
  const size = <b>{String(UNIT_TEST_SIZE)} phrases</b>;
  const pass = <b>{String(UNIT_TEST_PASS)} right</b>;
  if (mode === "out") {
    return (
      <>
        Already know unit {unit}? Answer {size}, typed. With {pass} the whole unit is saved as known
        and you skip its lessons.
      </>
    );
  }
  return (
    <>
      {size} from this unit, typed. Get {pass}{" "}
      {hasNext ? `to open unit ${String(unit + 1)}` : "to pass"}. A typo counts half.
    </>
  );
}

/** Round 9: before a unit test, what it is and how it is passed. */
export function TestIntro({ unit, title, mode, hasNext, from, onBack, onStart }: TestIntroProps) {
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <header className="py-2 pr-3 pl-4">
        <button
          type="button"
          aria-label={from === "progress" ? "Progress" : "Home"}
          onClick={onBack}
          className="text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <HomeIcon name="back" />
        </button>
      </header>
      <main className="mx-auto flex w-full max-w-(--w-exercise) flex-1 flex-col">
        <section className="flex flex-1 flex-col justify-center gap-4 px-5 py-6">
          <p className="text-ink-3 m-0 text-sm">
            {mode === "out" ? "Test out" : `Unit ${String(unit)} test`}
          </p>
          <h1 className="m-0 text-[2rem] leading-[1.05] font-extrabold tracking-[-0.02em]">
            {title}
          </h1>
          <p className="text-ink-2 m-0 text-lg leading-[1.45] [&_b]:text-ink">
            <Text unit={unit} mode={mode} hasNext={hasNext} />
          </p>
        </section>
        <div className="border-rule bg-paper sticky bottom-0 border-t px-4 pt-4 pb-8">
          <Button variant="accent" full onClick={onStart}>
            Start the test
          </Button>
        </div>
      </main>
    </div>
  );
}
