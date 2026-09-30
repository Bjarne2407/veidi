import type { ShadowingLine } from "@/components/exercise/shadowing-card";
import type { Content } from "@/contracts/content";
import type { Session } from "@/domain/planner";

/** Lines shadowed at the end of a session. */
const MAX_SHADOW_LINES = 2;

/**
 * Up to two `Lesson.shadow` lines from the lessons introduced this session. With none, one item
 * seen this session instead. Lines without audio are dropped: shadowing without sound is empty.
 */
export function shadowLines(
  content: Content,
  session: Session,
  audio: Readonly<Record<string, string>>,
): ShadowingLine[] {
  const lessons = content.units.flatMap((unit) => unit.lessons);
  const fromLessons = session.lessons.flatMap(
    (id) => lessons.find((lesson) => lesson.id === id)?.shadow ?? [],
  );
  const texts = fromLessons.slice(0, MAX_SHADOW_LINES);
  if (texts.length === 0) {
    const [seenId] = session.seen;
    const seen = lessons.flatMap((lesson) => lesson.items).find((item) => item.id === seenId);
    if (seen) texts.push(seen.et);
  }
  return texts.flatMap((et) => {
    const audioSrc = audio[et];
    return audioSrc ? [{ et, audioSrc }] : [];
  });
}
