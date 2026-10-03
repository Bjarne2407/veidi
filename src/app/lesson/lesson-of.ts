import type { Content, Lesson } from "@/contracts/content";

/** A lesson by id with its unit's number, or undefined when content has no such lesson. */
export function lessonOf(
  content: Content,
  id: string,
): { lesson: Lesson; unit: number } | undefined {
  for (const unit of content.units) {
    const lesson = unit.lessons.find((l) => l.id === id);
    if (lesson) return { lesson, unit: unit.unit };
  }
  return undefined;
}

/** Where "Practice these" goes on a lesson's page: a practice of that lesson. */
export const practiceHref = (id: string): string =>
  `/session?kind=practice&lesson=${encodeURIComponent(id)}`;
