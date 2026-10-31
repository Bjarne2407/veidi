"use client";

import { cn } from "cn";
import Link from "next/link";
import { useId, useState } from "react";

import { HomeIcon } from "@/components/home/home-icon";
import { StreakFlower } from "@/components/kit/streak-flower";
import { LessonList } from "@/components/progress/lesson-list";
import { unitFigure, unitSubtitle } from "@/components/progress/progress-copy";
import type { UnitView } from "@/components/progress/progress-types";
import { UnitTestRow } from "@/components/progress/unit-test-row";

/** One unit: a button (badge, name, subtitle, figure, chevron) that opens its lessons. */
export function UnitRow({ unit, openAtFirst }: { unit: UnitView; openAtFirst: boolean }) {
  const [open, setOpen] = useState(openAtFirst);
  const listId = useId();
  const locked = unit.state === "locked";
  const testOut = unit.testOutHref !== undefined;
  return (
    <li
      className={cn(
        "relative rounded-md",
        locked ? "outline-paper-2 outline-2 -outline-offset-2" : "bg-paper-2",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((o) => !o);
        }}
        className={cn(
          "text-ink grid min-h-11 w-full grid-cols-[40px_minmax(0,1fr)_auto_20px] items-center gap-x-3 gap-y-0.5 rounded-md p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          testOut && (locked ? "pr-36" : "pb-1"),
        )}
      >
        <span
          aria-hidden="true"
          className={cn("row-span-2 grid size-10 place-items-center", locked && "text-ink-3")}
        >
          {locked ? (
            <HomeIcon name="lock" className="size-5.5" />
          ) : (
            <StreakFlower filled={unit.state === "done" ? 7 : (unit.petals ?? 0)} size={40} />
          )}
        </span>
        <b className="font-semibold">{unit.name}</b>
        <small className="text-ink-2 col-start-2 text-xs">{unitSubtitle(unit)}</small>
        <span className="text-ink-2 col-start-3 row-span-2 row-start-1 text-sm font-bold">
          {unitFigure(unit)}
        </span>
        <HomeIcon
          name="chev"
          className={cn(
            "text-ink-3 col-start-4 row-span-2 row-start-1 transition-transform motion-reduce:transition-none",
            open ? "-rotate-90" : "rotate-90",
          )}
        />
      </button>
      {unit.testOutHref ? (
        <TestOutLink href={unit.testOutHref} unit={unit.number} beside={locked} />
      ) : null}
      <LessonList id={listId} unit={unit.number} lessons={unit.lessons} hidden={!open} />
      {unit.test ? <UnitTestRow test={unit.test} unit={unit.number} hidden={!open} /> : null}
    </li>
  );
}

/** Locked rows keep Test out beside the name; the active row gives it its own line under the subtitle. */
function TestOutLink({ href, unit, beside }: { href: string; unit: number; beside: boolean }) {
  return (
    <div className={beside ? "absolute top-3 right-11" : "pr-3 pb-3 pl-16"}>
      <Link
        href={href}
        aria-label={`Test out of unit ${String(unit)}`}
        className="bg-brand-soft text-ink rounded-tile inline-flex min-h-11 items-center px-3.5 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Test out
      </Link>
    </div>
  );
}
