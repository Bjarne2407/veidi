// Display facts for items by id (admin pages). Reads the generated content without the zod
// parse the learner uses, as phrasesFor does.
import { audio, content } from "@/generated/content";

export interface ItemInfo {
  et: string;
  en: string;
  unit: number;
  lessonId: string;
  lessonTitle: string;
  // 1-based place of the lesson in its unit.
  lessonPosition: number;
  audio: string | null;
}

const clips: Readonly<Record<string, string>> = audio;

// Info for each known id; ids no longer in the content are left out.
export function itemsFor(itemIds: Iterable<string>): Map<string, ItemInfo> {
  const wanted = new Set(itemIds);
  const found = new Map<string, ItemInfo>();
  if (wanted.size === 0) return found;
  for (const unit of content.units) {
    unit.lessons.forEach((lesson, index) => {
      for (const item of lesson.items) {
        if (!wanted.has(item.id)) continue;
        found.set(item.id, {
          et: item.et,
          en: item.en,
          unit: unit.unit,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          lessonPosition: index + 1,
          audio: clips[item.et] ?? null,
        });
      }
    });
  }
  return found;
}
