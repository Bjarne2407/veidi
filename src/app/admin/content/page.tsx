import { content } from "@/generated/content";
import { lessonStarts, phraseErrorRates } from "@/server/admin/content-quality";
import { phrasesFor } from "@/server/admin/report-phrases";

import { requireAdminPage } from "../require-admin-page";
import { LessonDropOff } from "./lesson-drop-off";
import { PhraseErrors } from "./phrase-errors";
import { lessonRows, phraseRows } from "./shape";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  await requireAdminPage();
  const [rates, starts] = await Promise.all([phraseErrorRates(new Date()), lessonStarts()]);
  const phrases = phrasesFor(rates.map((r) => r.itemId));

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Content quality</h2>
      <h3 className="text-lg font-semibold text-ink">Highest error rate</h3>
      <PhraseErrors rows={phraseRows(rates, phrases)} />
      <h3 className="text-lg font-semibold text-ink">Lesson drop-off</h3>
      <LessonDropOff rows={lessonRows(content, starts)} />
    </div>
  );
}
