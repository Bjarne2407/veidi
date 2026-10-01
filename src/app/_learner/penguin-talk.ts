import { kannel } from "@/client/sound";
import { PENGUIN_WORDS } from "@/components/kit/penguin-words";
import type { PenguinWord } from "@/components/kit/use-penguin-taps";
import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";

import { startedPool } from "./word-of-the-day";

const MAX_WORDS = 10;
// "About 20 characters" (blocked.md, 24 ui-pass): longer phrases would run past a 375 px screen.
const MAX_PHRASE_LENGTH = 20;

/**
 * What the home penguin says: the latest short phrases (at most 20 characters of Estonian) from
 * lessons the learner has started, the mockup's list while there are none. The same every render.
 */
export function homePenguinWords(
  content: Content,
  progress: ProgressState,
): readonly PenguinWord[] {
  const pool = startedPool(content, progress).filter(
    ({ item }) => item.et.length <= MAX_PHRASE_LENGTH,
  );
  if (pool.length === 0) return PENGUIN_WORDS;
  return pool.slice(-MAX_WORDS).map(({ item }) => ({ et: item.et, en: item.en }));
}

/** The soft note for a tap; the first tap is also the gesture that unlocks audio. */
export function playPenguinTap() {
  kannel.unlock();
  kannel.playTap();
}

export function playPenguinDrop() {
  kannel.playFlowerDrop();
}
