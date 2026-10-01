import { StreakFlower } from "@/components/kit/streak-flower";
import type { StreakView } from "@/components/progress/progress-types";

/**
 * Round 5 `.streak-panel`. The empty state is for a learner who has never practised
 * (longest 0), not for one whose streak broke: they keep their record and weeks.
 */
export function StreakPanel({ streak }: { streak: StreakView }) {
  const started = streak.longest > 0;
  return (
    <div className="bg-paper-2 grid justify-items-center gap-0.5 rounded-lg px-4 py-6 text-center">
      <StreakFlower filled={started ? streak.petalsThisWeek : 0} size={88} />
      <b className="mt-2 text-xl leading-normal font-bold">
        {started ? `${String(streak.days)}-day streak` : "Your first petal"}
      </b>
      <span className="text-ink-2 text-sm">
        {started
          ? `Longest so far: ${String(streak.longest)} ${streak.longest === 1 ? "day" : "days"}`
          : "Practice today and it grows. One petal a day, seven make a flower."}
      </span>
      {started ? (
        <div role="group" aria-label="Last four weeks" className="mt-4 flex gap-3">
          {streak.weeks.map((w) => (
            <div key={w.label} className="text-ink-3 grid justify-items-center gap-0.5 text-xs">
              <StreakFlower filled={w.petals} size={34} />
              {w.label}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
