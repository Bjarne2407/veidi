// Estonian text of reported items. Reads the generated content without the zod parse
// the learner uses (that parse is CPU the admin page does not need).
import { content } from "@/generated/content";

// The phrase for each known id; ids no longer in the content are left out.
export function phrasesFor(itemIds: Iterable<string>): Map<string, string> {
  const wanted = new Set(itemIds);
  const found = new Map<string, string>();
  if (wanted.size === 0) return found;
  for (const unit of content.units) {
    for (const lesson of unit.lessons) {
      for (const item of lesson.items) {
        if (wanted.has(item.id)) found.set(item.id, item.et);
      }
    }
  }
  return found;
}
