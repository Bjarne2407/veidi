import type { WeakSkill } from "@/components/progress/progress-types";

const NOTE =
  "text-ink-2 m-0 rounded-md p-4 text-left text-sm outline-2 -outline-offset-2 outline-paper-2";

/** "Needs practice": the weakest skills as meters, or an empty note before any sessions. */
export function WeakSkills({ skills }: { skills: readonly WeakSkill[] }) {
  return (
    <>
      <h2 className="mt-2 mb-0 text-left text-base font-bold">Needs practice</h2>
      {skills.length === 0 ? (
        <p className={NOTE}>
          Your weak spots show up here after a few sessions. Until then, everything counts as new.
        </p>
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0 text-left">
            {skills.map((s) => (
              <li key={s.name} className="grid gap-1.5">
                <div className="flex justify-between text-sm">
                  <b>{s.name}</b>
                  <span className="text-ink-3">{s.examples}</span>
                </div>
                <div
                  role="meter"
                  aria-label={`${s.name} strength`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(s.strength * 100)}
                  className="bg-paper-3 h-1.5 overflow-hidden rounded-pill"
                >
                  <span
                    className="bg-almost block h-full rounded-pill"
                    style={{ width: `${String(s.strength * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="text-ink-3 m-0 text-left text-xs">
            Spare minutes in a session go to these.
          </p>
        </>
      )}
    </>
  );
}
