import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";

/**
 * Phrases learned: cards for items that are still in the content. The same
 * definition as `phrasesLearned` in src/app/progress/progress-view.ts.
 */
export function phrasesLearned(content: Content, progress: ProgressState): number {
  const live = new Set(
    content.units.flatMap((u) =>
      u.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id)),
    ),
  );
  return Object.keys(progress.cards).filter((id) => live.has(id)).length;
}
