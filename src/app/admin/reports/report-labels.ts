import type { ReportCategory, ReportContext } from "@/contracts/api";

// Same wording as the report sheet in src/components/report/report-sheet.tsx and as
// src/app/admin/overview/open-reports-panel.tsx, which does not export it.
export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  estonian: "Estonian is wrong",
  translation: "Translation is wrong",
  audio: "Audio sounds wrong",
  bug: "App bug",
  other: "Other",
};

type Mode = NonNullable<ReportContext["mode"]>;

// The exercise names the admin pages use (the mockup's "Wrong answers by exercise").
export const MODE_LABELS: Record<Mode, string> = {
  tiles: "Word tiles",
  produce: "Typing",
  cloze: "Gap",
  dictate: "Dictation",
};
