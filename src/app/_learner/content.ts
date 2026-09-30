import { contentSchema } from "@/contracts/content";
import { content as generated } from "@/generated/content";

/** The generated content, parsed once (its `as const` type does not take a cast). */
export const CONTENT = contentSchema.parse(generated);
