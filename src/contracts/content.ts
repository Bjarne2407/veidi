// Curriculum shape: content/unit-NN.json, same format as the old app's
// lessons/unit-NN.json. Validated at build time (plan 02). Frozen after plan 00.
import { z } from "zod";

// Stable forever: events refer to them (decision A9).
const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase letters, digits and dashes");
export const itemIdSchema = idSchema;
export const lessonIdSchema = idSchema;
export const dialogueIdSchema = idSchema;

// g: grammar, t: topic, s: sound. Mode tags (m:produce, …) are derived, never in content.
export const tagSchema = z
  .string()
  .regex(/^[gts]:[a-z0-9]+(-[a-z0-9]+)*$/, "g:, t: or s: plus a slug");
export const soundTagSchema = z.string().regex(/^s:[a-z0-9]+(-[a-z0-9]+)*$/, "s: plus a slug");
export type Tag = z.infer<typeof tagSchema>;

// Trusted HTML from content/ (grammar and sound notes), written by us.
const htmlSchema = z.string().min(1);

export const itemSchema = z.strictObject({
  id: itemIdSchema,
  et: z.string().min(1),
  en: z.string().min(1),
  note: z.string().min(1).optional(),
  // Other accepted answers.
  alt: z.array(z.string().min(1)).optional(),
  // No typo slack (ta / te, oleme / olete).
  strict: z.boolean().optional(),
  // The gap word for fill-the-gap cards, with a hint.
  cloze: z.string().min(1).optional(),
  hint: z.string().min(1).optional(),
  tags: z.array(tagSchema).min(1),
  // Base forms, for coverage checks.
  words: z.array(z.string().min(1)),
  // Kept so old events still resolve; replay skips them.
  removed: z.literal(true).optional(),
});
export type Item = z.infer<typeof itemSchema>;

const wordSchema = z.strictObject({ et: z.string().min(1), en: z.string().min(1) });

export const soundPairSchema = z.strictObject({
  tag: soundTagSchema,
  words: z.tuple([wordSchema, wordSchema]),
});
export type SoundPair = z.infer<typeof soundPairSchema>;

export const lessonSchema = z.strictObject({
  id: lessonIdSchema,
  title: z.string().min(1),
  situation: z.string().min(1),
  grammar: htmlSchema,
  sound: z
    .strictObject({
      note: htmlSchema,
      pairs: z.array(soundPairSchema).optional(),
    })
    .optional(),
  items: z.array(itemSchema).min(1),
  // Lines for shadowing at the end of a session.
  shadow: z.array(z.string().min(1)),
});
export type Lesson = z.infer<typeof lessonSchema>;

export const dialogueSchema = z.strictObject({
  id: dialogueIdSchema,
  title: z.string().min(1),
  lines: z
    .array(
      z.strictObject({
        who: z.string().min(1),
        et: z.string().min(1),
        en: z.string().min(1),
      }),
    )
    .min(1),
  questions: z.array(
    z
      .strictObject({
        q: z.string().min(1),
        options: z.array(z.string().min(1)).min(2),
        // Index into options.
        answer: z.int().nonnegative(),
      })
      .refine((q) => q.answer < q.options.length, { message: "answer index out of range" }),
  ),
});
export type Dialogue = z.infer<typeof dialogueSchema>;

export const unitSchema = z.strictObject({
  unit: z.int().positive(),
  title: z.string().min(1),
  goal: z.string().min(1),
  lessons: z.array(lessonSchema).min(1),
  dialogue: dialogueSchema.optional(),
});
export type Unit = z.infer<typeof unitSchema>;

// content/tags.json: tag → label shown to the learner.
export const tagLabelsSchema = z.record(tagSchema, z.string().min(1));
export type TagLabels = z.infer<typeof tagLabelsSchema>;

// What the build emits and the app ships.
export const contentSchema = z.strictObject({
  units: z.array(unitSchema),
  tags: tagLabelsSchema,
});
export type Content = z.infer<typeof contentSchema>;
