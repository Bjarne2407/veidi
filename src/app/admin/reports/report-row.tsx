import type { ReportCategory, ReportContext } from "@/contracts/api";

import { ResolveButton } from "./resolve-button";

// Same wording as the report sheet in src/components/report/report-sheet.tsx.
const CATEGORY_LABELS: Record<ReportCategory, string> = {
  estonian: "Estonian is wrong",
  translation: "Translation is wrong",
  audio: "Audio sounds wrong",
  bug: "App bug",
  other: "Other",
};

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export interface ReportRowProps {
  id: string;
  itemId: string | null;
  /** Estonian text of the item; null when there is no item or it left the content. */
  phrase: string | null;
  category: ReportCategory;
  note: string;
  context: ReportContext;
  createdAt: string;
  resolvedAt: string | null;
}

function Field({ label, value }: { label: string; value: string | undefined }) {
  if (value === undefined || value === "") return null;
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="shrink-0 text-ink-2">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  );
}

export function ReportRow({
  id,
  itemId,
  phrase,
  category,
  note,
  context,
  createdAt,
  resolvedAt,
}: ReportRowProps) {
  const isResolved = resolvedAt !== null;
  const shownPhrase = phrase ?? itemId;
  return (
    <li
      className={`min-w-0 rounded-lg bg-paper-2 px-4 pt-4 ${isResolved ? "pb-4 text-ink-2" : "pb-2 text-ink"}`}
    >
      {shownPhrase ? (
        <p className={`font-semibold break-words ${isResolved ? "text-ink-2" : "text-ink"}`}>
          {shownPhrase}
        </p>
      ) : null}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0 break-words">{CATEGORY_LABELS[category]}</span>
        <span>{DATE.format(new Date(createdAt))}</span>
      </div>
      {note ? <p className="mt-2 break-words whitespace-pre-wrap">{note}</p> : null}
      <dl className="mt-2 flex flex-col gap-1">
        <Field label="Exercise" value={context.mode} />
        <Field label="Typed" value={context.answer} />
        <Field label="Page" value={context.path} />
        <Field label="Version" value={context.appVersion} />
      </dl>
      {isResolved ? (
        <p className="mt-2">Resolved</p>
      ) : (
        <div className="mt-2 -ml-5">
          <ResolveButton id={id} />
        </div>
      )}
    </li>
  );
}
