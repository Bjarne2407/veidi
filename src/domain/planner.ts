// The session planner, ported from the old model.mjs. The domain never
// mutates, so a session is a value: planNext returns the next one and the
// controller records what was shown. "Today" and card dates are read at the
// device's current offset (decision A15). Items marked removed count as absent.
import type { Activity, CardActivity, DialogueActivity, SoundActivity } from "@/contracts/activity";
import type { SESSION_MINUTES } from "@/contracts/api";
import type { Content, Item, Lesson, SoundPair } from "@/contracts/content";
import type { AnswerMode } from "@/contracts/events";
import type { CardState, ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { retrievability } from "@/domain/srs";
import {
  type LessonStatus,
  lessonStatus,
  secPerReview,
  type TagStat,
  tagStats,
  unitStatus,
  weakest,
} from "@/domain/stats";

const MINUTE_MS = 60_000;
const LEARN_AHEAD_MS = 20 * MINUTE_MS;
// With a lesson waiting, reviews get at most half the time.
const REVIEW_SHARE_WITH_LESSON = 0.5;
// The first lesson of a session may start with this share of its estimate left.
const FIRST_LESSON_FIT = 0.6;
const LESSON_BASE_MS = 60_000;
const LESSON_ITEM_MS = 15_000;
const REVIEWS_TO_VARY = 5;
// Typed modes of a review card (P15); produce gets the rest, and the gap share without a gap.
const CLOZE_SHARE = 0.4;
const DICTATE_SHARE = 0.25;
const SOUND_DRILL_EVERY = 6;
const WEAK_TAGS = 3;
// Cards this likely to be recalled are not worth an extra round.
const EXTRA_MAX_RECALL = 0.97;

type SessionMinutes = (typeof SESSION_MINUTES)[number];

// A session: { start, budget (ms, Infinity = open), seen: Set, lastTopic, extra: 0, soundDone: Set, dialoguesDone: Set }
export interface Session {
  readonly startMs: number;
  // Infinity for an open session.
  readonly budgetMs: number;
  // Item ids shown in this session.
  readonly seen: ReadonlySet<string>;
  // Topic tag of the last item shown, so the next one can vary it.
  readonly lastTopic: string | null;
  // Leftover-time rounds planned so far (past the dialogue check); every 6th
  // is a sound drill.
  readonly extraCount: number;
  // Sound tags drilled in this session.
  readonly soundDone: ReadonlySet<string>;
  // Dialogue ids played in this session.
  readonly dialoguesDone: ReadonlySet<string>;
  // Lesson ids introduced in this session, in order.
  readonly lessons: readonly string[];
}

export interface Plan {
  // Null when the budget is used up or nothing is left to do.
  activity: Activity | null;
  session: Session;
}

// A fresh session of 5, 10 or 15 minutes, or open (null).
export function newSession(startMs: number, minutes: SessionMinutes | null): Session {
  return {
    startMs,
    budgetMs: minutes ? minutes * MINUTE_MS : Infinity,
    seen: new Set(),
    lastTopic: null,
    extraCount: 0,
    soundDone: new Set(),
    dialoguesDone: new Set(),
    lessons: [],
  };
}

// A card with its live item.
interface Entry {
  id: string;
  item: Item;
  card: CardState;
}

const liveItemsByContent = new WeakMap<Content, Map<string, Item>>();

function liveItems(content: Content): Map<string, Item> {
  let items = liveItemsByContent.get(content);
  if (!items) {
    items = new Map();
    for (const unit of content.units) {
      for (const lesson of unit.lessons) {
        for (const item of lesson.items) if (!item.removed) items.set(item.id, item);
      }
    }
    liveItemsByContent.set(content, items);
  }
  return items;
}

function entries(content: Content, progress: ProgressState): Entry[] {
  const items = liveItems(content);
  return Object.entries(progress.cards).flatMap(([id, card]) => {
    const item = items.get(id);
    return item ? [{ id, item, card }] : [];
  });
}

// Time to introduce a lesson: a minute, plus per item a look and two answers.
export function estimateLessonMs(lesson: Lesson, progress: ProgressState): number {
  const items = lesson.items.filter((item) => !item.removed).length;
  return LESSON_BASE_MS + items * (LESSON_ITEM_MS + 2 * secPerReview(progress) * 1000);
}

// Learning and relearning cards due by limitMs; a card with no due date is
// never due. Cards never answered come first, earliest due first (the lesson's
// order). Then the answered ones, so a second showing never replays the
// lesson: those off the last topic first, each group in an order hashed from
// id and reps (plan 48).
function learningDueBy(all: readonly Entry[], limitMs: number, session: Session): Entry[] {
  return all
    .flatMap((e) => {
      const { dueAtMs, reps } = e.card;
      if (e.card.state === "review" || dueAtMs === null || dueAtMs > limitMs) return [];
      const group = reps === 0 ? 0 : topicOf(e.item) === session.lastTopic ? 2 : 1;
      return [{ e, group, rank: reps === 0 ? dueAtMs : hashish(`${e.id}:${reps}`) }];
    })
    .sort((a, b) => a.group - b.group || a.rank - b.rank)
    .map(({ e }) => e);
}

// The card answered last. From the progress, not the session, so it holds
// across "keep going" (plan 48).
const justShown = (progress: ProgressState): string | undefined =>
  Object.entries(progress.cards).reduce<[string | undefined, number]>(
    (last, [id, { lastReviewAtMs: at }]) => (at !== null && at > last[1] ? [id, at] : last),
    [undefined, -Infinity],
  )[0];

// Most-forgotten first; among the five weakest, avoid repeating the last topic.
function pickReview(
  reviewsDue: readonly Entry[],
  session: Session,
  nowMs: number,
  offsetMin: number,
): Entry | undefined {
  const ranked = reviewsDue
    .map((e) => ({ e, recall: retrievability(e.card, nowMs, offsetMin) }))
    .sort((a, b) => a.recall - b.recall)
    .map(({ e }) => e);
  return (
    ranked.slice(0, REVIEWS_TO_VARY).find((e) => topicOf(e.item) !== session.lastTopic) ?? ranked[0]
  );
}

// The next lesson, and whether it is overdue, if it may start and fits the time
// left. The first lesson of a session may run a little over; a second one must
// fit completely.
function lessonThatFits(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): Extract<LessonStatus, { ok: true }> | null {
  const ls = lessonStatus(content, progress, nowMs, offsetMin);
  if (!ls.ok) return null;
  const leftMs = session.budgetMs - (nowMs - session.startMs);
  const share = session.lessons.length ? 1 : FIRST_LESSON_FIT;
  const fits = leftMs === Infinity || leftMs >= share * estimateLessonMs(ls.lesson, progress);
  return fits ? ls : null;
}

// A timed session introduces one lesson; another only once nothing else is
// left (decision P4). An open session has no such limit.
const hadItsLesson = (session: Session): boolean =>
  session.budgetMs !== Infinity && session.lessons.length > 0;

// A sound drill right after a lesson's sound note, then an overdue lesson (P4),
// then learning due, then the lesson or due reviews, then learning due soon,
// then extras, then (P4) a timed session's next lesson.
export function planNext(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): Plan {
  const elapsedMs = nowMs - session.startMs;
  const leftMs = session.budgetMs - elapsedMs;
  if (leftMs <= 0) return { activity: null, session };
  const all = entries(content, progress);
  const cardPlan = (e: Entry): Plan => ({ activity: cardActivity(e), session });

  const noteDrill = soundAfterNote(content, progress, session, nowMs, offsetMin);
  if (noteDrill) return { activity: noteDrill, session };

  const next = hadItsLesson(session)
    ? null
    : lessonThatFits(content, progress, session, nowMs, offsetMin);
  const lessonPlan = (lesson: Lesson): Plan => ({ activity: { kind: "lesson", lesson }, session });
  if (next?.overdue) return lessonPlan(next.lesson);

  const learningDue = learningDueBy(all, nowMs, session)[0];
  if (learningDue) return cardPlan(learningDue);

  const today = dayKey(nowMs, offsetMin);
  const isDueToday = ({ dueAtMs }: CardState): boolean =>
    dueAtMs !== null && dayKey(dueAtMs, offsetMin) <= today;
  const reviewsDue = all.filter((e) => e.card.state === "review" && isDueToday(e.card));
  // Never in an open session: its budget is Infinity.
  const reviewsHadTheirShare = elapsedMs >= REVIEW_SHARE_WITH_LESSON * session.budgetMs;
  if (next && (!reviewsDue.length || reviewsHadTheirShare)) return lessonPlan(next.lesson);

  const review = pickReview(reviewsDue, session, nowMs, offsetMin);
  if (review) return cardPlan(review);

  // Learn-ahead never repeats the card just shown; a card due now may follow itself.
  const last = justShown(progress);
  const soon = learningDueBy(all, nowMs + LEARN_AHEAD_MS, session).find((e) => e.id !== last);
  if (soon) return cardPlan(soon);

  return planLast(content, progress, session, nowMs, offsetMin, all);
}

// Extras; with none left, the next lesson of a timed session that had its
// one, if it fits completely.
function planLast(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
  all: readonly Entry[],
): Plan {
  const extra = planExtra(content, progress, session, nowMs, offsetMin, all);
  if (extra.activity || !hadItsLesson(session)) return extra;
  const next = lessonThatFits(content, progress, session, nowMs, offsetMin);
  return next ? { activity: { kind: "lesson", lesson: next.lesson }, session } : extra;
}

const topicOf = (item: Item): string | null => item.tags.find((t) => t.startsWith("t:")) ?? null;

// Tiles while the reducer has the card on tiles (docs/standards.md, also for
// gap and dictation cards). A learning card fills the gap if the item has one,
// else produces. A review card rotates gap fill, whole phrase and dictation
// (decision P15), picked from the card and its review count.
export function modeFor(e: Pick<Entry, "id" | "item" | "card">): AnswerMode {
  if (e.card.inputMode === "tiles") return "tiles";
  if (e.card.state !== "review") return e.item.cloze ? "cloze" : "produce";
  const u = hashish(`${e.id}:${e.card.reps}`);
  if (u < DICTATE_SHARE) return "dictate";
  if (u < DICTATE_SHARE + CLOZE_SHARE && e.item.cloze) return "cloze";
  return "produce";
}

function cardActivity(e: Entry, isExtra = false): CardActivity {
  return { kind: "card", id: e.id, mode: modeFor(e), isExtra };
}

// Deterministic per card and review count, so re-planning keeps the mode. FNV-1a,
// then one mixing step so ids a digit apart (u01-w1:3, u01-w2:3) still spread.
function hashish(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619);
  return (Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0) / 4294967296;
}

// The first dialogue of a unit whose lessons are all introduced, not played yet.
function dialogueFor(
  content: Content,
  progress: ProgressState,
  session: Session,
): DialogueActivity | null {
  for (const unit of content.units) {
    const d = unit.dialogue;
    if (
      d &&
      progress.dialogues[d.id] === undefined &&
      !session.dialoguesDone.has(d.id) &&
      unitStatus(content, progress, unit.unit).done
    ) {
      return { kind: "dialogue", unit: unit.unit, dialogue: d };
    }
  }
  return null;
}

// Weakest skill with at least a few answers, else the lowest-recall cards overall.
function weakSpotCard(
  all: readonly Entry[],
  stats: readonly TagStat[],
  session: Session,
  nowMs: number,
  offsetMin: number,
): CardActivity | null {
  const weak = weakest(stats).filter((s) => !s.tag.startsWith("s:"));
  const pool = all.filter((e) => e.card.state === "review" && !session.seen.has(e.id));
  for (const s of [...weak.slice(0, WEAK_TAGS), null]) {
    const best = pool
      .filter((e) => !s || e.item.tags.includes(s.tag) || `m:${modeFor(e)}` === s.tag)
      .map((e) => ({ e, recall: retrievability(e.card, nowMs, offsetMin) }))
      .filter(({ recall }) => recall < EXTRA_MAX_RECALL)
      .sort((a, b) => a.recall - b.recall)[0];
    if (best) return { ...cardActivity(best.e, true), ...(s ? { focus: s.tag } : {}) };
  }
  return null;
}

// Time left over: a dialogue from a finished unit, then alternate weak-spot cards and a sound drill.
function planExtra(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
  all: readonly Entry[],
): Plan {
  const dialogue = dialogueFor(content, progress, session);
  if (dialogue) return { activity: dialogue, session };
  const stats = tagStats(content, progress, nowMs, offsetMin);
  const next: Session = { ...session, extraCount: session.extraCount + 1 };
  if (next.extraCount % SOUND_DRILL_EVERY === 0) {
    const sound = soundDrillFor(content, progress, stats, session);
    if (sound) return { activity: sound, session: next };
  }
  const activity =
    weakSpotCard(all, stats, session, nowMs, offsetMin) ??
    soundDrillFor(content, progress, stats, session);
  return { activity, session: next };
}

// Blocked.md "09 sound drill placement": the lesson just introduced has a
// sound note, so the next activity drills one of its sounds. Not once one of
// them is drilled (a tag is drilled once per session, whichever lesson or
// leftover round did it) or the lesson's cards have started, so a re-plan
// never puts it mid-lesson. Its other sounds are left to the leftover drills.
function soundAfterNote(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): SoundActivity | null {
  const id = session.lessons.at(-1);
  const lesson = content.units.flatMap((unit) => unit.lessons).find((l) => l.id === id);
  const tags = new Set(lesson?.sound?.pairs?.map((p) => p.tag));
  const started =
    [...tags].some((t) => session.soundDone.has(t)) ||
    (lesson?.items.some((item) => session.seen.has(item.id)) ?? false);
  if (!tags.size || started) return null;
  return soundDrillFor(
    content,
    progress,
    tagStats(content, progress, nowMs, offsetMin),
    session,
    tags,
  );
}

// Sound pairs of the lessons introduced so far, optionally of one tag.
export function soundPairs(content: Content, progress: ProgressState, tag?: string): SoundPair[] {
  return content.units
    .flatMap((unit) => unit.lessons)
    .filter((lesson) => progress.lessons[lesson.id] !== undefined)
    .flatMap((lesson) => lesson.sound?.pairs ?? [])
    .filter((pair) => !tag || pair.tag === tag);
}

// A drill for the least accurate sound not drilled this session, optionally
// among `only`, its pairs without repeated word pairs.
function soundDrillFor(
  content: Content,
  progress: ProgressState,
  stats: readonly TagStat[],
  session: Session,
  only?: ReadonlySet<string>,
): SoundActivity | null {
  const accuracy = (t: string): number => stats.find((s) => s.tag === t)?.accuracy ?? 0;
  const tag = [...new Set(soundPairs(content, progress).map((p) => p.tag))]
    .filter((t) => !session.soundDone.has(t) && (!only || only.has(t)))
    .sort((a, b) => accuracy(a) - accuracy(b))[0];
  if (tag === undefined) return null;
  const key = (p: SoundPair): string => p.words.map((w) => w.et).join("|");
  const found = soundPairs(content, progress, tag);
  const pairs = found.filter((p, n) => found.findIndex((q) => key(q) === key(p)) === n);
  return { kind: "sound", tag, pairs };
}
