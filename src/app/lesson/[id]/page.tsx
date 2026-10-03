import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CONTENT } from "../../_learner/content";
import { lessonOf } from "../lesson-of";
import { LessonEntry } from "./lesson-entry";

export const metadata: Metadata = {
  title: "Lesson",
};

/** A lesson's page. An id content does not know is not found here; one not introduced, on the client. */
export default async function LessonRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!lessonOf(CONTENT, id)) notFound();
  return <LessonEntry id={id} />;
}
