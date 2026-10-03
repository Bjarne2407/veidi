import { describe, expect, it } from "vitest";

import { CONTENT } from "../../_learner/content";
import { LessonEntry } from "./lesson-entry";
import LessonRoute, { metadata } from "./page";

const route = (id: string) => LessonRoute({ params: Promise.resolve({ id }) });

describe("lesson page route", () => {
  it("is not found for an id content does not know", async () => {
    await expect(route("u99-9")).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("hands a known lesson's id to the learner entry", async () => {
    const id = CONTENT.units[0]?.lessons[0]?.id ?? "";
    const page = await route(id);
    expect(page.type).toBe(LessonEntry);
    expect(page.props).toEqual({ id });
  });

  it("is titled Lesson", () => {
    expect(metadata.title).toBe("Lesson");
  });
});
