import type { WordOfTheDayData } from "@/components/home/word-of-the-day";
import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { dayKey, dayNumber } from "@/domain/days";

/**
 * One phrase per day from a unit the learner has started, the same all day (4 am rollover) and
 * not the same tomorrow. Removed phrases are skipped; undefined until a lesson is started.
 */
export function wordOfTheDay(
  content: Content,
  progress: ProgressState,
  audio: Readonly<Record<string, string>>,
  nowMs: number,
  offsetMin: number,
): WordOfTheDayData | undefined {
  const pool = content.units.flatMap((u) =>
    u.lessons
      .filter((l) => progress.lessons[l.id] !== undefined)
      .flatMap((l) => l.items.filter((i) => !i.removed).map((item) => ({ item, unit: u.unit }))),
  );
  if (pool.length === 0) return undefined;
  // Consecutive days walk the pool in order; a pool of one repeats, which is all it can do.
  const pick = pool[dayNumber(dayKey(nowMs, offsetMin)) % pool.length];
  if (!pick) return undefined;
  const src = audio[pick.item.et];
  return {
    et: pick.item.et,
    en: pick.item.en,
    unit: pick.unit,
    ...(src ? { audioSrc: src } : {}),
  };
}
