import { content } from "@/generated/content";
import { itemsFor } from "@/server/admin/content-items";
import { lessonStarts, phraseErrorRates } from "@/server/admin/content-quality";

import { AdminPanel } from "../parts/admin-panel";
import { SegmentedControl } from "../parts/segmented-control";
import { requireAdminPage } from "../require-admin-page";
import { LessonDropOff } from "./lesson-drop-off";
import { PhraseErrors } from "./phrase-errors";
import { lessonRows, parseRange, phraseRows } from "./shape";

export const dynamic = "force-dynamic";

const RANGES = [
  { value: "30d", label: "30 days" },
  { value: "all", label: "All time" },
] as const;
const RANGE_HREFS = { "30d": "/admin/content", all: "/admin/content?range=all" } as const;

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const range = parseRange((await searchParams).range);
  const [rates, starts] = await Promise.all([phraseErrorRates(new Date(), range), lessonStarts()]);
  const items = itemsFor(rates.map((r) => r.itemId));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 lg:col-span-12">
        <h1 className="text-xl font-semibold text-ink">Content</h1>
        <span className="text-ink-2 text-sm">Phrases with 5 or more attempts</span>
      </div>
      <AdminPanel
        title="Hardest phrases"
        aside={<SegmentedControl options={RANGES} value={range} hrefs={RANGE_HREFS} />}
        className="lg:col-span-8"
      >
        <PhraseErrors rows={phraseRows(rates, items)} />
      </AdminPanel>
      <div className="flex flex-col gap-4 lg:col-span-12">
        <h2 className="text-lg font-semibold text-ink">Lesson drop-off</h2>
        <LessonDropOff rows={lessonRows(content, starts)} />
      </div>
    </div>
  );
}
