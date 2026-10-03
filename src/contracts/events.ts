// Progress events, shared by client and server. The event log is append-only
// (decision A8); the reducer in src/domain replays it. Frozen after plan 00;
// offsetMin was added later under decision A15.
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

// The device's UTC offset in minutes when the event happened, positive east of
// UTC: 180 in Tallinn in summer (EEST), 60 in Berlin in winter. The opposite
// sign of Date#getTimezoneOffset. Day keys come from at + offsetMin, so a
// replay gives the same days on every device (decision A15). UTC-12 to UTC+14.
export const MIN_OFFSET_MIN = -720;
export const MAX_OFFSET_MIN = 840;
export const offsetMinSchema = z.int().min(MIN_OFFSET_MIN).max(MAX_OFFSET_MIN);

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
  offsetMin: offsetMinSchema,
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
  offsetMin: offsetMinSchema,
  kind: z.literal("sound"),
  ref: soundTagSchema,
  data: z.strictObject({ isCorrect: z.boolean() }),
});

// A finished dialogue quiz.
const dialogueEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  offsetMin: offsetMinSchema,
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
  offsetMin: offsetMinSchema,
  kind: z.literal("lesson"),
  ref: lessonIdSchema,
  data: z.strictObject({}),
});

// Practice time, counted towards the day (streak, daily capacity).
const timeEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  offsetMin: offsetMinSchema,
  kind: z.literal("time"),
  ref: z.literal("session"),
  data: z.strictObject({ ms: z.int().positive() }),
});

// A finished unit test (plan 57): a gate after the unit's last lesson, or a
// test-out of a unit not started. The reducer works the score out from the
// lists, so a replay never re-grades. Each list holds an item once; almost and
// missed are disjoint subsets of asked.
export const UNIT_TEST_MODES = ["gate", "out"] as const;
export const MAX_UNIT = 99;
const unique = (ids: string[]) => new Set(ids).size === ids.length;
const unitTestEventSchema = z.strictObject({
  id: eventIdSchema,
  at: atMsSchema,
  offsetMin: offsetMinSchema,
  kind: z.literal("test"),
  ref: z.literal("unit"),
  data: z
    .strictObject({
      unit: z.int().min(1).max(MAX_UNIT),
      mode: z.enum(UNIT_TEST_MODES),
      asked: z
        .array(itemIdSchema)
        .min(1)
        .max(20)
        .refine(unique, { message: "asked repeats an item" }),
      almost: z.array(itemIdSchema).max(20),
      missed: z.array(itemIdSchema).max(20),
    })
    .refine(
      (d) =>
        unique([...d.almost, ...d.missed]) &&
        [...d.almost, ...d.missed].every((id) => d.asked.includes(id)),
      { message: "almost and missed must be different items that were asked" },
    ),
});

export const eventSchema = z.discriminatedUnion("kind", [
  answerEventSchema,
  soundEventSchema,
  dialogueEventSchema,
  lessonEventSchema,
  timeEventSchema,
  unitTestEventSchema,
]);

export type ProgressEvent = z.infer<typeof eventSchema>;
export type EventKind = ProgressEvent["kind"];
export type AnswerEvent = Extract<ProgressEvent, { kind: "answer" }>;
export type SoundEvent = Extract<ProgressEvent, { kind: "sound" }>;
export type DialogueEvent = Extract<ProgressEvent, { kind: "dialogue" }>;
export type LessonEvent = Extract<ProgressEvent, { kind: "lesson" }>;
export type TimeEvent = Extract<ProgressEvent, { kind: "time" }>;
export type UnitTestEvent = Extract<ProgressEvent, { kind: "test" }>;
