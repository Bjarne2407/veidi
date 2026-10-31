import Link from "next/link";

import { testLine } from "@/components/progress/progress-copy";
import type { UnitTestView } from "@/components/progress/progress-types";

/** The "Unit test" row under a unit's lessons (round 9): its line, and "Start" while offered. */
export function UnitTestRow({
  test,
  unit,
  hidden,
}: {
  test: UnitTestView;
  unit: number;
  hidden: boolean;
}) {
  return (
    <div
      hidden={hidden}
      className="mr-2 mb-2 ml-15 flex min-h-12 items-center justify-between gap-2 px-2 py-1"
    >
      <span className="font-semibold">
        Unit test
        <br />
        <small className="text-ink-2 text-xs font-normal">{testLine(test)}</small>
      </span>
      {test.state === "offered" && test.href ? (
        <Link
          href={test.href}
          aria-label={`Start the unit ${String(unit)} test`}
          className="bg-brand text-brand-ink rounded-tile inline-flex min-h-11 items-center px-3.5 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Start
        </Link>
      ) : null}
    </div>
  );
}
