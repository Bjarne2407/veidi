export interface ProgressStatsProps {
  phrasesLearned: number;
  unitsDone: number;
  minutesThisWeek: number;
}

/** Round 5 `.stats`: three figures in a ruled box. */
export function ProgressStats({ phrasesLearned, unitsDone, minutesThisWeek }: ProgressStatsProps) {
  const cells = [
    { n: phrasesLearned, label: "phrases learned" },
    { n: unitsDone, label: "units done" },
    { n: minutesThisWeek, label: "minutes this week" },
  ];
  return (
    <div className="border-paper-2 grid grid-cols-3 rounded-md border-2 text-center">
      {cells.map((c) => (
        <div key={c.label} className="border-paper-2 grid px-1 py-3 not-first:border-l-2">
          <b className="text-xl font-bold">{c.n}</b>
          <span className="text-ink-2 text-xs">{c.label}</span>
        </div>
      ))}
    </div>
  );
}
