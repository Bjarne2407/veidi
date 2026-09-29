// Progress events, shared by client and server. The event log is append-only
// (decision A8); the reducer in src/domain replays it. Frozen after plan 00.
import { z } from "zod";

import {
  dialogueIdSchema,
  itemIdSchema,
  lessonIdSchema,
  soundTagSchema,
} from "@/contracts/content";

export const eventIdSchema = z.uuid({ version: "v7" });

// Milliseconds since the epoch, set on the client when the event happened.
export const atMsSchema = z.int().nonnegative();

export const answerModeSchema = z.enum(["tiles", "produce", "cloze", "dictate"]);
export type AnswerMode = z.infer<typeof answerModeSchema>;

// ok = right, almost = typo (counts as right), wrong = wrong.
export const answerResultSchema = z.enum(["ok", "almost", "wrong"]);
export type AnswerResult = z.infer<typeof answerResultSchema>;

// FSRS ratings. Stored on the answer so replay never re-grades.
export const RATING = { again: 1, hard: 2, good: 3, easy: 4 } as const;
export const ratingSchema = z.literal([RATING.again, RATING.hard, RATING.good, RATING.easy]);
export type Rating = z.infer<typeof ratingSchema>;

export const MAX_TYPED_ANSWER_LENGTH = 500;

const answerEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  kind: z.literal("answer"),
  ref: itemIdSchema,
  data: z.strictObject({
    mode: answerModeSchema,
    result: answerResultSchema,
    rating: ratingSchema,
    // Time from showing the prompt to checking the answer.
    ms: z.int().nonnegative(),
    // What the learner typed or built. Kept for leeches and reports.
    answer: z.string().max(MAX_TYPED_ANSWER_LENGTH).optional(),
  }),
});

// One pick in a sound drill; ref is the sound tag (s:length, …).
const soundEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  kind: z.literal("sound"),
  ref: soundTagSchema,
  data: z.strictObject({ isCorrect: z.boolean() }),
});

// A finished dialogue quiz.
const dialogueEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  kind: z.literal("dialogue"),
  ref: dialogueIdSchema,
  data: z
    .strictObject({ score: z.int().nonnegative(), of: z.int().positive() })
    .refine((d) => d.score <= d.of, { message: "score exceeds question count" }),
});

// A lesson was introduced: its items become cards.
const lessonEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  kind: z.literal("lesson"),
  ref: lessonIdSchema,
  data: z.strictObject({}),
});

// Practice time, counted towards the day (streak, daily capacity).
const timeEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  kind: z.literal("time"),
  ref: z.literal("session"),
  data: z.strictObject({ ms: z.int().positive() }),
});

export const eventSchema = z.discriminatedUnion("kind", [
  answerEventSchema,
  soundEventSchema,
  dialogueEventSchema,
  lessonEventSchema,
  timeEventSchema,
]);

export type ProgressEvent = z.infer<typeof eventSchema>;
export type EventKind = ProgressEvent["kind"];
export type AnswerEvent = Extract<ProgressEvent, { kind: "answer" }>;
export type SoundEvent = Extract<ProgressEvent, { kind: "sound" }>;
export type DialogueEvent = Extract<ProgressEvent, { kind: "dialogue" }>;
export type LessonEvent = Extract<ProgressEvent, { kind: "lesson" }>;
export type TimeEvent = Extract<ProgressEvent, { kind: "time" }>;
