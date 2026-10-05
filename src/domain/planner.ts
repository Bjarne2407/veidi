// The session planner, ported from the old model.mjs. The domain never
// mutates, so a session is a value: planNext returns the next one and the
// controller records what was shown. "Today" and card dates are read at the
// device's current offset (decision A15). Items marked removed count as absent.
// A session is one of four kinds (P17, plan 51; the test, P19 and plan 57),
// none of them timed (P5).
import type { Activity, CardActivity, DialogueActivity, SoundActivity } from "@/contracts/activity";
import type { Content, Item, Lesson, SoundPair } from "@/contracts/content";
import type { AnswerMode } from "@/contracts/events";
import type { CardState, ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { soundDrillFor } from "@/domain/planner-sound";
import { retrievability } from "@/domain/srs";
import {
  lessonStatus,
  secPerReview,
  type TagStat,
  tagStats,
  unitStatus,
  weakest,
} from "@/domain/stats";
import { planTest, type TestKind, type TestQuestion } from "@/domain/unit-test";

const MINUTE_MS = 60_000;
// A learning card due within this long may be shown now.
export const LEARN_AHEAD_MS = 20 * MINUTE_MS;
// A review ends after this many card answers; "keep going" starts the next batch.
export const REVIEW_BATCH = 30;
const LESSON_BASE_MS = 60_000;
const LESSON_ITEM_MS = 15_000;
const REVIEWS_TO_VARY = 5;
// Typed modes of a review card (P15); produce gets the rest, and the gap share without a gap.
export const CLOZE_SHARE = 0.4;
export const DICTATE_SHARE = 0.25;
const SOUND_DRILL_EVERY = 6;
const WEAK_TAGS = 3;
// Cards this likely to be recalled are not worth an extra round.
const EXTRA_MAX_RECALL = 0.97;

// The next lesson and its cards; due learning and reviews; or one introduced
// lesson's cards again; or a unit test.
export type SessionKind =
  { kind: "lesson" } | { kind: "review" } | { kind: "practice"; lessonId: string } | TestKind;

export interface Session {
  readonly startMs: number;
  readonly kind: SessionKind;
  // Item ids shown in this session.
  readonly seen: ReadonlySet<string>;
  // Card answers in this session, repeats included.
  readonly answers: number;
  // Topic tag of the last item shown, so the next one can vary it.
  readonly lastTopic: string | null;
  // A review only: cards due at its start (reviews due today, learning due
  // within LEARN_AHEAD_MS but the card just shown unless due now), set by its
  // first plan; home's "Review {n} phrases" reads it. Zero means leftovers.
  readonly dueAtStart: number | null;
  // Leftover rounds planned so far (past the dialogue check); every 6th is a
  // sound drill while the session drilled none.
  readonly extraCount: number;
  // Sound tags drilled in this session.
  readonly soundDone: ReadonlySet<string>;
  // Dialogue ids played in this session.
  readonly dialoguesDone: ReadonlySet<string>;
  // Lesson ids introduced in this session, in order.
  readonly lessons: readonly string[];
  // A test only: its questions, set by its first plan (none when the test
  // wasn't offered then).
  readonly questions: readonly TestQuestion[] | null;
  // False once the learner can't listen (UX11): no dictation, sound drill or
  // dialogue is planned. The controller flips it mid-session; every plan reads it.
  readonly listening: boolean;
}

export interface Plan {
  // Null when the session is over.
  activity: Activity | null;
  session: Session;
}

export function newSession(startMs: number, kind: SessionKind, { listening = true } = {}): Session {
  return {
    startMs,
    kind,
    seen: new Set(),
    answers: 0,
    lastTopic: null,
    dueAtStart: null,
    extraCount: 0,
    soundDone: new Set(),
    dialoguesDone: new Set(),
    lessons: [],
    questions: null,
    listening,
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
    const all = content.units.flatMap((u) => u.lessons.flatMap((l) => l.items));
    items = new Map(all.filter((item) => !item.removed).map((item) => [item.id, item] as const));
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
// The planner no longer reads it; scripts/simulate-learner.ts does.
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

// A review card due on the learner's day or before (days turn at 4 am local, A15).
const isReviewDue = ({ state, dueAtMs }: CardState, nowMs: number, offsetMin: number): boolean =>
  state === "review" && dueAtMs !== null && dayKey(dueAtMs, offsetMin) <= dayKey(nowMs, offsetMin);

// Branches on the session's kind. No kind ends by the clock.
export function planNext(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): Plan {
  const { kind } = session;
  if (kind.kind === "practice") return planPractice(content, progress, session, kind.lessonId);
  const plan = { lesson: planLesson, review: planReview, test: planTest }[kind.kind];
  return plan(content, progress, session, nowMs, offsetMin);
}

// The next lesson when lessonStatus lets one start, its sound note's drill,
// then its learning cards due now or within LEARN_AHEAD_MS until none is left.
// Here only, the card just shown may come back through learn-ahead when it is
// the lesson's last (plan 51), so the last card is never stranded.
function planLesson(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): Plan {
  const id = session.lessons[0];
  if (id === undefined) {
    const ls = lessonStatus(content, progress, nowMs, offsetMin);
    return { activity: ls.ok ? { kind: "lesson", lesson: ls.lesson } : null, session };
  }
  const own = new Set(lessonById(content, id)?.items.map((item) => item.id));
  const cards = entries(content, progress).filter((e) => own.has(e.id));
  const dueNow = learningDueBy(cards, nowMs, session)[0];
  const last = justShown(progress);
  const soon = learningDueBy(cards, nowMs + LEARN_AHEAD_MS, session);
  const pick = dueNow ?? soon.find((e) => e.id !== last) ?? soon[0];
  const noteDrill = soundAfterNote(content, progress, session, nowMs, offsetMin);
  return { activity: noteDrill ?? (pick ? cardActivity(pick, session) : null), session };
}

// Today's planner without a lesson (P4 as amended 2026-10-02): learning due,
// then due reviews, then learning due soon, then a waiting dialogue. With
// nothing due at its start, the leftovers instead. At most REVIEW_BATCH answers.
function planReview(
  content: Content,
  progress: ProgressState,
  start: Session,
  nowMs: number,
  offsetMin: number,
): Plan {
  if (start.answers >= REVIEW_BATCH) return { activity: null, session: start };
  const all = entries(content, progress);
  const reviewsDue = all.filter((e) => isReviewDue(e.card, nowMs, offsetMin));
  // Learn-ahead never repeats the card just shown; a card due now may follow itself.
  const dueNow = learningDueBy(all, nowMs, start);
  const last = justShown(progress);
  const soon = learningDueBy(all, nowMs + LEARN_AHEAD_MS, start).filter(
    (e) => e.id !== last || dueNow.includes(e),
  );
  const dueAtStart = start.dueAtStart ?? reviewsDue.length + soon.length;
  const session = start.dueAtStart === null ? { ...start, dueAtStart } : start;
  const pick = dueNow[0] ?? pickReview(reviewsDue, start, nowMs, offsetMin) ?? soon[0];
  if (pick) return { activity: cardActivity(pick, session), session };
  if (!session.dueAtStart) return planExtra(content, progress, session, nowMs, offsetMin, all);
  return { activity: dialogueFor(content, progress, session), session };
}

// An introduced lesson's live cards, each once, in an order hashed from id and
// reps (a different key from modeFor's, so the order is not grouped by mode),
// ties broken by id.
function planPractice(
  content: Content,
  progress: ProgressState,
  session: Session,
  lessonId: string,
): Plan {
  const lesson = lessonById(content, lessonId);
  if (!lesson || progress.lessons[lesson.id] === undefined) return { activity: null, session };
  const own = new Set(lesson.items.map((item) => item.id));
  const next = entries(content, progress)
    .filter((e) => own.has(e.id) && !session.seen.has(e.id))
    .map((e) => ({ e, rank: hashish(`order:${e.id}:${e.card.reps}`) }))
    .sort((a, b) => a.rank - b.rank || (a.e.id < b.e.id ? -1 : 1))[0];
  return { activity: next ? cardActivity(next.e, session) : null, session };
}

const lessonById = (content: Content, id: string | undefined): Lesson | undefined =>
  content.units.flatMap((unit) => unit.lessons).find((l) => l.id === id);

const topicOf = (item: Item): string | null => item.tags.find((t) => t.startsWith("t:")) ?? null;

// Tiles while the reducer has the card on tiles (docs/standards.md, also for
// gap and dictation cards). A learning card on its last step (1) produces the
// whole phrase, so a new card graduates only on a right whole phrase (P15);
// on step 0, and a relearning card, it fills the gap if the item has one, else
// produces. A review card rotates gap fill, whole phrase and dictation (P15),
// picked from the card and its review count. Without listening (UX11) a card
// that would be dictation takes the gap if the item has one, else the whole
// phrase.
export function modeFor(e: Pick<Entry, "id" | "item" | "card">, listening = true): AnswerMode {
  if (e.card.inputMode === "tiles") return "tiles";
  if (e.card.state === "learning" && e.card.step === 1) return "produce";
  if (e.card.state !== "review") return e.item.cloze ? "cloze" : "produce";
  const u = hashish(`${e.id}:${e.card.reps}`);
  if (u < DICTATE_SHARE) return listening ? "dictate" : e.item.cloze ? "cloze" : "produce";
  if (u < DICTATE_SHARE + CLOZE_SHARE && e.item.cloze) return "cloze";
  return "produce";
}

function cardActivity(e: Entry, { listening }: Session, isExtra = false): CardActivity {
  return { kind: "card", id: e.id, mode: modeFor(e, listening), isExtra };
}

// Deterministic per card and review count, so re-planning keeps the mode. FNV-1a,
// then one mixing step so ids a digit apart (u01-w1:3, u01-w2:3) still spread.
export function hashish(s: string): number {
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
  if (!session.listening) return null;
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
      .filter(
        (e) => !s || e.item.tags.includes(s.tag) || `m:${cardActivity(e, session).mode}` === s.tag,
      )
      .map((e) => ({ e, recall: retrievability(e.card, nowMs, offsetMin) }))
      .filter(({ recall }) => recall < EXTRA_MAX_RECALL)
      .sort((a, b) => a.recall - b.recall)[0];
    if (best) return { ...cardActivity(best.e, session, true), ...(s ? { focus: s.tag } : {}) };
  }
  return null;
}

// Leftovers of a review that had nothing due: a dialogue from a finished unit,
// then weak-spot cards, every sixth round a sound drill if none was drilled;
// with no card, nothing (P4).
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
  const card = weakSpotCard(all, stats, session, nowMs, offsetMin);
  const sound =
    card && !noDrill(session) && next.extraCount % SOUND_DRILL_EVERY === 0
      ? soundDrillFor(content, progress, stats)
      : null;
  return { activity: sound ?? card, session: next };
}

// No drill without listening, or once the session drilled a sound (one a session).
const noDrill = (session: Session): boolean => !session.listening || session.soundDone.size > 0;

// Blocked.md "09 sound drill placement": the lesson just introduced has a
// sound note, so the next activity drills one of its sounds. Not once the
// session drilled any sound (one drill per session, plan 48) or the lesson's
// cards have started, so a re-plan never puts it mid-lesson.
function soundAfterNote(
  content: Content,
  progress: ProgressState,
  session: Session,
  nowMs: number,
  offsetMin: number,
): SoundActivity | null {
  const lesson = lessonById(content, session.lessons.at(-1));
  const tags = new Set(lesson?.sound?.pairs?.map((p) => p.tag));
  const started = lesson?.items.some((item) => session.seen.has(item.id)) ?? false;
  if (!tags.size || noDrill(session) || started) return null;
  return soundDrillFor(content, progress, tagStats(content, progress, nowMs, offsetMin), tags);
}

// Sound pairs of the lessons introduced so far, optionally of one tag.
export function soundPairs(content: Content, progress: ProgressState, tag?: string): SoundPair[] {
  return content.units
    .flatMap((unit) => unit.lessons)
    .filter((lesson) => progress.lessons[lesson.id] !== undefined)
    .flatMap((lesson) => lesson.sound?.pairs ?? [])
    .filter((pair) => !tag || pair.tag === tag);
}
