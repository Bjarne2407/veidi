import type { Ref } from "react";

import { FlowerPetals } from "@/components/kit/flower-petals";
import type { FlightRect } from "@/components/summary/bud-flight";

/** The session-end bud, fixed at the meter's rect, ready to fly. All seven petals open. */
export function BudFlyer({ from, ref }: { from: FlightRect; ref: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-flyer=""
      className="pointer-events-none fixed z-50"
      style={{ left: from.left, top: from.top, width: from.width, height: from.height }}
    >
      <svg viewBox="0 0 40 40" className="size-full overflow-visible">
        <FlowerPetals cx={20} cy={20} r={8.5} filled={7} centerClass="fill-ink" />
      </svg>
    </div>
  );
}
