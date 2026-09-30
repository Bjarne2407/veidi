import type { SoundPair } from "@/contracts/content";

/** Trials in one sound drill, as in the old app. */
export const TRIALS = 6;

export interface Trial {
  pair: SoundPair;
  /** Which word of the pair plays. */
  target: 0 | 1;
}

// Which word plays: alternates each time a pair comes round again, and starts from the pair's
// words, so the answer is not always the first word. No randomness in render.
function startsWith(pair: SoundPair): 0 | 1 {
  const text = pair.words.map((w) => w.et).join("|");
  let sum = 0;
  for (const char of text) sum += char.charCodeAt(0);
  return sum % 2 === 0 ? 0 : 1;
}

/** The drill's trials: the pairs in turn, `TRIALS` in all, each repeat playing the other word. */
export function soundTrials(pairs: readonly SoundPair[]): Trial[] {
  return Array.from({ length: TRIALS }, (_, i) => {
    const pair = pairs[i % pairs.length];
    if (!pair) throw new Error("sound drill without pairs");
    const round = Math.floor(i / pairs.length);
    return { pair, target: (startsWith(pair) + round) % 2 === 0 ? 0 : 1 };
  });
}
