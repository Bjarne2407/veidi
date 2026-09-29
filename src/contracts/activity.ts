// What the planner (plan 09) hands the session UI next, as in the old
// model.mjs planNext. Frozen after plan 00.
import { z } from "zod";

import {
  dialogueSchema,
  itemIdSchema,
  lessonSchema,
  soundPairSchema,
  soundTagSchema,
} from "@/contracts/content";
import { answerModeSchema } from "@/contracts/events";

const cardActivitySchema = z.strictObject({
  kind: z.literal("card"),
  id: itemIdSchema,
  mode: answerModeSchema,
  // Leftover practice after due reviews and the lesson.
  isExtra: z.boolean(),
  // The weak tag an extra card was picked for.
  focus: z.string().optional(),
});

const lessonActivitySchema = z.strictObject({
  kind: z.literal("lesson"),
  lesson: lessonSchema,
});

const dialogueActivitySchema = z.strictObject({
  kind: z.literal("dialogue"),
  unit: z.int().positive(),
  dialogue: dialogueSchema,
});

const soundActivitySchema = z.strictObject({
  kind: z.literal("sound"),
  tag: soundTagSchema,
  pairs: z.array(soundPairSchema).min(1),
});

export const activitySchema = z.discriminatedUnion("kind", [
  cardActivitySchema,
  lessonActivitySchema,
  dialogueActivitySchema,
  soundActivitySchema,
]);

export type Activity = z.infer<typeof activitySchema>;
export type CardActivity = Extract<Activity, { kind: "card" }>;
export type LessonActivity = Extract<Activity, { kind: "lesson" }>;
export type DialogueActivity = Extract<Activity, { kind: "dialogue" }>;
export type SoundActivity = Extract<Activity, { kind: "sound" }>;
