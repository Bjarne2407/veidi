import type { SessionController } from "@/client/session-controller";
import { phraseGroups } from "@/components/exercise/phrase-groups";
import type { Content, Item, Lesson } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";

import { CONTENT } from "../_learner/content";

/** A phrase group to show alone: its lesson, its items and its place among the lesson's groups. */
export interface ShownGroup {
  lesson: Lesson;
  items: readonly Item[];
  index: number;
  count: number;
}

const groupKey = (lessonId: string, index: number) => `${lessonId}:${String(index)}`;

// The groups shown so far in each round (one round is one controller).
const SHOWN = new WeakMap<SessionController, Set<string>>();

function shownIn(controller: SessionController): Set<string> {
  let set = SHOWN.get(controller);
  if (!set) {
    set = new Set();
    SHOWN.set(controller, set);
  }
  return set;
}

/** Notes that this round showed the group, so its cards no longer open with its screen. */
export function markGroupShown(controller: SessionController, lessonId: string, index: number) {
  shownIn(controller).add(groupKey(lessonId, index));
}

function lessonsByItem(content: Content): Map<string, Lesson> {
  const map = new Map<string, Lesson>();
  for (const unit of content.units) {
    for (const lesson of unit.lessons) for (const item of lesson.items) map.set(item.id, lesson);
  }
  return map;
}

const LESSON_OF = lessonsByItem(CONTENT);

/**
 * The group to show before this card: the card was never answered and its group was not shown in
 * this round. Null otherwise.
 */
function groupBefore(
  progress: ProgressState,
  itemId: string,
  shown: ReadonlySet<string>,
): ShownGroup | null {
  if ((progress.cards[itemId]?.reps ?? 0) > 0) return null;
  const lesson = LESSON_OF.get(itemId);
  if (!lesson) return null;
  const groups = phraseGroups(lesson);
  const index = groups.findIndex((g) => g.some((item) => item.id === itemId));
  const items = groups[index];
  if (!items || shown.has(groupKey(lesson.id, index))) return null;
  return { lesson, items, index, count: groups.length };
}

/** `groupBefore` for the round of this controller; a unit test asks, it never shows a group. */
export function groupToShow(controller: SessionController, itemId: string): ShownGroup | null {
  if (controller.session().kind.kind === "test") return null;
  return groupBefore(controller.progress(), itemId, shownIn(controller));
}
