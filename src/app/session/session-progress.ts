import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { LEARN_AHEAD_MS, REVIEW_BATCH, type Session } from "@/domain/planner";

const liveItemIds = (content: Content, lessonId: string | undefined): string[] =>
  content.units
    .flatMap((unit) => unit.lessons)
    .find((lesson) => lesson.id === lessonId)
    ?.items.filter((item) => !item.removed)
    .map((item) => item.id) ?? [];

const share = (done: number, of: number): number =>
  of > 0 ? Math.min(1, Math.max(0, done / of)) : 0;

/** A test's answers so far over its questions (the sample's length, 20 normally); null otherwise. */
export function testCount(session: Session): { done: number; of: number } | null {
  if (session.kind.kind !== "test" || !session.questions) return null;
  const of = session.questions.length;
  return { done: Math.min(session.answers, of), of };
}

/**
 * The flower meter's value, 0 to 1, by the session's kind (plan 51). A lesson: its live items
 * whose card is done (left learning, or due later than LEARN_AHEAD_MS) over all of them. A
 * practice: answers over the lesson's cards. A review: answers over the cards due at its start,
 * at most REVIEW_BATCH; a review of leftovers (nothing due at its start) over REVIEW_BATCH.
 */
export function sessionProgress(
  session: Session,
  content: Content,
  progress: ProgressState,
  nowMs: number,
): number {
  const { kind } = session;
  const count = testCount(session);
  if (count) return share(count.done, count.of);
  if (kind.kind === "lesson") {
    const items = liveItemIds(content, session.lessons[0]);
    const done = items.filter((id) => {
      const card = progress.cards[id];
      if (!card) return false;
      return (
        card.state === "review" || card.dueAtMs === null || card.dueAtMs > nowMs + LEARN_AHEAD_MS
      );
    });
    return share(done.length, items.length);
  }
  if (kind.kind === "practice") {
    const cards = liveItemIds(content, kind.lessonId).filter((id) => progress.cards[id]);
    return share(session.answers, cards.length);
  }
  if (session.dueAtStart === null) return 0;
  const batch =
    session.dueAtStart === 0 ? REVIEW_BATCH : Math.min(session.dueAtStart, REVIEW_BATCH);
  return share(session.answers, batch);
}
