import type { Item, Lesson } from "@/contracts/content";

const MAX_GROUP = 4;

/**
 * A lesson's live items in groups of at most 4, as even as possible, in lesson order, the larger
 * groups first (11 gives 4, 4, 3). Removed items are left out before grouping.
 */
export function phraseGroups(lesson: Lesson): Item[][] {
  const live = lesson.items.filter((item) => item.removed !== true);
  const count = Math.ceil(live.length / MAX_GROUP);
  const groups: Item[][] = [];
  let from = 0;
  for (let g = 0; g < count; g += 1) {
    const size = Math.floor(live.length / count) + (g < live.length % count ? 1 : 0);
    groups.push(live.slice(from, from + size));
    from += size;
  }
  return groups;
}
