// The sound drill, split from the planner for its size limit.
import type { SoundActivity } from "@/contracts/activity";
import type { Content, SoundPair } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { soundPairs } from "@/domain/planner";
import type { TagStat } from "@/domain/stats";

// A drill for the least accurate sound, optionally among `only`, its pairs
// without repeated word pairs. Callers ask only while the session drilled none.
export function soundDrillFor(
  content: Content,
  progress: ProgressState,
  stats: readonly TagStat[],
  only?: ReadonlySet<string>,
): SoundActivity | null {
  const accuracy = (t: string): number => stats.find((s) => s.tag === t)?.accuracy ?? 0;
  const tag = [...new Set(soundPairs(content, progress).map((p) => p.tag))]
    .filter((t) => !only || only.has(t))
    .sort((a, b) => accuracy(a) - accuracy(b))[0];
  if (tag === undefined) return null;
  const key = (p: SoundPair): string => p.words.map((w) => w.et).join("|");
  const found = soundPairs(content, progress, tag);
  const pairs = found.filter((p, n) => found.findIndex((q) => key(q) === key(p)) === n);
  return { kind: "sound", tag, pairs };
}
