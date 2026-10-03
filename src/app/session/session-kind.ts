// Which kind of session the route runs (plan 51, P17): `/session?kind=lesson|review|practice`,
// with `&lesson={id}` for a practice. What "keep going" starts after the summary. And the
// top bar's name for each kind.
import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { newSession, planNext, type SessionKind } from "@/domain/planner";
import { lessonStatus } from "@/domain/stats";

/** The query values as `URLSearchParams.get` gives them. */
export interface KindParams {
  kind: string | null;
  lesson: string | null;
}

/** The learner's progress at a moment, at the device's offset. */
export interface KindContext {
  content: Content;
  progress: ProgressState;
  nowMs: number;
  offsetMin: number;
}

const LESSON: SessionKind = { kind: "lesson" };
const REVIEW: SessionKind = { kind: "review" };

const lessonAvailable = ({ content, progress, nowMs, offsetMin }: KindContext): boolean =>
  lessonStatus(content, progress, nowMs, offsetMin).ok;

const isIntroduced = (content: Content, progress: ProgressState, id: string): boolean =>
  progress.lessons[id] !== undefined &&
  content.units.some((unit) => unit.lessons.some((lesson) => lesson.id === id));

/**
 * The kind the URL asks for. A `lesson` (or no kind, or one we don't know) is a lesson when one
 * may start now, else a review. A `practice` needs an introduced lesson, else it is a review.
 */
export function sessionKindFrom(params: KindParams, at: KindContext): SessionKind {
  if (params.kind === "review") return REVIEW;
  if (params.kind === "practice") {
    const id = params.lesson;
    return id && isIntroduced(at.content, at.progress, id)
      ? { kind: "practice", lessonId: id }
      : REVIEW;
  }
  return lessonAvailable(at) ? LESSON : REVIEW;
}

/**
 * What "keep going" starts, as home would offer it first: a lesson if one may start, else a
 * review if a fresh one has anything to show (due cards or leftovers). Null hides the button.
 */
export function keepGoingKind(at: KindContext): SessionKind | null {
  if (lessonAvailable(at)) return LESSON;
  const { content, progress, nowMs, offsetMin } = at;
  const first = planNext(content, progress, newSession(nowMs, REVIEW), nowMs, offsetMin);
  return first.activity ? REVIEW : null;
}

/** The top bar's name of the kind: a practice is a review of a learned lesson. */
export function kindLabel(kind: SessionKind): string {
  return kind.kind === "lesson" ? "New lesson" : "Review";
}
