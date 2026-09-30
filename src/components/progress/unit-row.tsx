import { cn } from "cn";

import { HomeIcon } from "@/components/home/home-icon";
import { StreakFlower } from "@/components/kit/streak-flower";
import { unitFigure, unitSubtitle } from "@/components/progress/progress-copy";
import type { UnitView } from "@/components/progress/progress-types";

/** One unit: badge (flower or lock), name, subtitle, figure. */
export function UnitRow({ unit }: { unit: UnitView }) {
  const locked = unit.state === "locked";
  return (
    <li
      className={cn(
        "grid grid-cols-[40px_1fr_auto] items-center gap-x-3 gap-y-0.5 rounded-md py-3 pr-4 pl-3 text-left",
        locked ? "text-ink outline-2 -outline-offset-2 outline-paper-2" : "bg-paper-2",
      )}
    >
      <span className={cn("row-span-2 grid size-10 place-items-center", locked && "text-ink-3")}>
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
    </li>
  );
}
