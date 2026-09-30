"use client";

import { Dialog } from "@base-ui/react/dialog";
import { usePathname } from "next/navigation";
import { type ReactElement, useState } from "react";

import { Penguin } from "@/components/kit/penguin";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { MAX_REPORT_NOTE_LENGTH, type ReportCategory } from "@/contracts/api";

import { postReport } from "./post-report";
import { buildReportContext, type ReportContextInput } from "./report-context";

// Order and wording from docs/architecture.md.
const CATEGORIES: { value: ReportCategory; label: string }[] = [
  { value: "estonian", label: "Estonian is wrong" },
  { value: "translation", label: "Translation is wrong" },
  { value: "audio", label: "Audio sounds wrong" },
  { value: "bug", label: "App bug" },
  { value: "other", label: "Other" },
];

type Status = "editing" | "sending" | "failed" | "sent";

export interface ReportSheetProps extends Pick<ReportContextInput, "itemId" | "mode" | "answer"> {
  /** Omit when controlling `open`, e.g. from the exercise top bar's flag. */
  trigger?: ReactElement | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The card being reported; shown as a quote. */
  phrase?: { et: string; en: string } | undefined;
  /** Label of the button on the success state. */
  closeLabel?: string | undefined;
  theme?: "light" | "dark" | undefined;
}

interface FormProps extends Pick<ReportSheetProps, "itemId" | "mode" | "answer" | "phrase"> {
  closeLabel: string;
}

function SentState({ closeLabel }: { closeLabel: string }) {
  return (
    <div className="grid justify-items-center gap-2 py-2 text-center">
      <Penguin pose="happy" size={80} />
      <h2 className="text-xl font-bold tracking-[-0.01em]">Report sent</h2>
      <p className="text-ink-2 text-sm">Thank you. Fixes go out with the next update.</p>
      <Dialog.Close render={<Button full className="mt-2" />}>{closeLabel}</Dialog.Close>
    </div>
  );
}

interface ChipsProps {
  value: ReportCategory | null;
  onChange: (value: ReportCategory) => void;
}

function CategoryChips({ value, onChange }: ChipsProps) {
  return (
    <div role="group" aria-label="What's wrong" className="flex flex-wrap gap-2">
      {CATEGORIES.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={value === c.value}
          onClick={() => {
            onChange(c.value);
          }}
          className="border-rule text-ink-2 aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-ink focus-visible:outline-ring min-h-11 rounded-pill border-2 px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

// Mounted only while the sheet is open, so reopening starts a fresh form.
function ReportForm({ itemId, mode, answer, phrase, closeLabel }: FormProps) {
  const pathname = usePathname();
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Status>("editing");

  async function send() {
    if (category === null) return;
    setStatus("sending");
    try {
      await postReport({
        itemId: itemId ?? null,
        category,
        note,
        context: buildReportContext({ itemId, mode, answer, path: pathname }),
      });
      setStatus("sent");
    } catch (error) {
      console.error("[report] send failed", error);
      setStatus("failed");
    }
  }

  if (status === "sent") return <SentState closeLabel={closeLabel} />;

  const isSending = status === "sending";
  return (
    <>
      {phrase ? (
        <div className="bg-paper-2 my-3 rounded-sm px-3.5 py-2.5">
          <b className="block font-semibold">{phrase.et}</b>
          <span className="text-ink-2 text-sm">{phrase.en}</span>
        </div>
      ) : null}
      <CategoryChips value={category} onChange={setCategory} />
      <textarea
        aria-label="Details"
        rows={3}
        maxLength={MAX_REPORT_NOTE_LENGTH}
        placeholder="What should it say? (optional)"
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
        className="border-rule focus:border-brand placeholder:text-ink-3 my-3 w-full resize-none rounded-md border-2 bg-transparent px-3.5 py-3 outline-none"
      />
      {status === "failed" ? (
        <p role="alert" className="text-wrong text-sm">
          Couldn&apos;t send the report. Please try again.
        </p>
      ) : null}
      <Button
        variant="accent"
        full
        disabled={category === null || isSending}
        aria-busy={isSending}
        onClick={() => void send()}
      >
        Send report
      </Button>
    </>
  );
}

export function ReportSheet({
  trigger,
  open,
  onOpenChange,
  phrase,
  closeLabel,
  theme,
  ...context
}: ReportSheetProps) {
  // exactOptionalPropertyTypes: pass these on only when defined.
  const sheetProps = {
    ...(trigger ? { trigger } : {}),
    ...(open !== undefined ? { open } : {}),
    ...(onOpenChange ? { onOpenChange } : {}),
    ...(theme ? { theme } : {}),
  };
  return (
    <Sheet title="Report a mistake" {...sheetProps}>
      <ReportForm {...context} phrase={phrase} closeLabel={closeLabel ?? "Close"} />
    </Sheet>
  );
}
