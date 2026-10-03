// What the reducer (plan 05) builds from the event log. Frozen after plan 00.
import { z } from "zod";

import { dialogueIdSchema, itemIdSchema, lessonIdSchema } from "@/contracts/content";
import { atMsSchema } from "@/contracts/events";

// Calendar day with the 4 am rollover, "YYYY-MM-DD" (src/domain/days.ts).
export const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export type DayKey = z.infer<typeof dayKeySchema>;

// The part of a card the scheduler reads and writes (src/domain/srs.ts).
export const srsCardSchema = z.strictObject({
  state: z.enum(["learning", "review", "relearning"]),
  // Index into the (re)learning steps; null in review.
  step: z.int().nonnegative().nullable(),
  // Null until the first review.
  stabilityDays: z.number().positive().nullable(),
  difficulty: z.number().min(1).max(10).nullable(),
  dueAtMs: atMsSchema.nullable(),
  lastReviewAtMs: atMsSchema.nullable(),
});
export type SrsCard = z.infer<typeof srsCardSchema>;

export const inputModeSchema = z.enum(["tiles", "typing"]);
export type InputMode = z.infer<typeof inputModeSchema>;

// Tiles ↔ typing, rule in docs/standards.md.
export const TILE_CORRECT_TO_TYPING = 1;
export const TILE_CORRECT_TO_TYPING_AFTER_FALLBACK = 1;
export const TYPED_WRONG_TO_TILES = 2;

export const MAX_LAST_WRONG_ANSWERS = 3;

export const cardStateSchema = srsCardSchema.extend({
  reps: z.int().nonnegative(),
  // Counted only for Again from review state.
  lapses: z.int().nonnegative(),
  introducedAtMs: atMsSchema,
  inputMode: inputModeSchema,
  // Correct tile answers since the card last went to tiles.
  tileCorrect: z.int().nonnegative(),
  // Wrong typed answers in a row; typos neither count nor reset.
  typedWrongStreak: z.int().nonnegative(),
  // True once the card fell back from typing to tiles: then one correct tile
  // answer is enough, and tile answers rate Hard instead of Good.
  hasFallenBack: z.boolean(),
  // Newest last, for leeches.
  lastWrongAnswers: z.array(z.string()).max(MAX_LAST_WRONG_ANSWERS),
});
export type CardState = z.infer<typeof cardStateSchema>;

// Running accuracy per tag (g:, t:, s: and derived m: mode tags).
export const tagStateSchema = z.strictObject({
  accuracy: z.number().min(0).max(1),
  count: z.int().nonnegative(),
});
export type TagState = z.infer<typeof tagStateSchema>;

export const dayStateSchema = z.strictObject({
  practiceMs: z.int().nonnegative(),
  reviews: z.int().nonnegative(),
  correct: z.int().nonnegative(),
  // Items introduced that day.
  fresh: z.int().nonnegative(),
});
export type DayState = z.infer<typeof dayStateSchema>;

export const dialogueStateSchema = z.strictObject({
  day: dayKeySchema,
  score: z.int().nonnegative(),
  of: z.int().positive(),
});

// Unit tests (plan 57): 20 phrases of the unit, passed with 16 right.
export const UNIT_TEST_SIZE = 20;
export const UNIT_TEST_PASS = 16;

// The last attempt at a unit's test: one attempt per unit per day.
export const unitTestStateSchema = z.strictObject({
  lastDay: dayKeySchema,
  passed: z.boolean(),
});
export type UnitTestState = z.infer<typeof unitTestStateSchema>;

export const SPEED_WINDOW = 50;
export const ANSWER_MS_WINDOW = 200;

export const progressStateSchema = z.strictObject({
  cards: z.record(itemIdSchema, cardStateSchema),
  tags: z.record(z.string(), tagStateSchema),
  days: z.record(dayKeySchema, dayStateSchema),
  // ms per character of recent correct produce answers, for Easy (newest last).
  speedMsPerChar: z.array(z.number().nonnegative()).max(SPEED_WINDOW),
  // Recent answer times, for seconds per review (newest last).
  recentAnswerMs: z.array(z.int().nonnegative()).max(ANSWER_MS_WINDOW),
  // Lesson → day it was introduced.
  lessons: z.record(lessonIdSchema, dayKeySchema),
  dialogues: z.record(dialogueIdSchema, dialogueStateSchema),
  // Unit number (as a string) → its last test attempt.
  tests: z.record(z.string().regex(/^[1-9]\d*$/), unitTestStateSchema),
});
export type ProgressState = z.infer<typeof progressStateSchema>;
