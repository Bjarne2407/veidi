import type { Content, Item, Lesson } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";
import type { Session } from "@/domain/planner";

export interface CanNowSay {
  lesson: Lesson;
  /** The lesson's live phrases answered right (a typo counts) in this session, in lesson order. */
  items: Item[];
}

/**
 * One entry per lesson introduced in this session, in that order, with the phrases of it answered
 * right at least once in this session. A lesson with none is left out.
 */
export function canNowSay(
  content: Content,
  session: Session,
  events: readonly ProgressEvent[],
): CanNowSay[] {
  const lessons = content.units.flatMap((unit) => unit.lessons);
  const right = new Set(
    events.flatMap((event) =>
      event.kind === "answer" && event.data.result !== "wrong" ? [event.ref] : [],
    ),
  );
  return session.lessons.flatMap((id) => {
    const lesson = lessons.find((l) => l.id === id);
    if (!lesson) return [];
    const items = lesson.items.filter((item) => item.removed !== true && right.has(item.id));
    return items.length > 0 ? [{ lesson, items }] : [];
  });
}
