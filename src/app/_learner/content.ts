import { contentSchema } from "@/contracts/content";
import { audio, content as generated, dialogueAudio, soundNotes } from "@/generated/content";

/** The generated content, parsed once (its `as const` type does not take a cast). */
export const CONTENT = contentSchema.parse(generated);

/** Audio paths keyed by Estonian text: items, shadow lines and sound-pair words. */
export const AUDIO: Readonly<Record<string, string>> = audio;

/** Audio paths of each dialogue's lines, in line order, keyed by dialogue id. */
export const DIALOGUE_AUDIO: Readonly<Record<string, readonly string[]>> = dialogueAudio;

/** The sound drill's feedback lines, keyed by sound tag. */
export const SOUND_NOTES: Readonly<Record<string, { right: string; wrong: string }>> = soundNotes;
