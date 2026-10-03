"use client";

import { useState } from "react";

import type { DailyOverview } from "@/server/admin/overview-daily";

import { AdminPanel } from "../parts/admin-panel";
import { SegmentedControl } from "../parts/segmented-control";
import { AnswersBarsLoader } from "./answers-bars-loader";
import { type AnswersMode, MODE_TITLE } from "./answers-mode";

const OPTIONS = [
  { value: "answers", label: "Answers" },
  { value: "people", label: "People" },
  { value: "minutes", label: "Minutes" },
] as const;

// The panel: the title follows the chosen mode, the chart below is browser only.
export function AnswersChart({ data }: { data: DailyOverview[] }) {
  const [mode, setMode] = useState<AnswersMode>("answers");
  return (
    <AdminPanel
      title={MODE_TITLE[mode]}
      aside={
        <div className="flex flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span className="text-ink-2 flex gap-3 text-xs">
            {mode === "answers" ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <i className="bg-brand size-2.5 rounded-[3px]" />
                  Right
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="bg-wrong size-2.5 rounded-[3px]" />
                  Wrong
                </span>
              </>
            ) : null}
          </span>
          <SegmentedControl options={OPTIONS} value={mode} onChange={setMode} />
        </div>
      }
    >
      <AnswersBarsLoader data={data} mode={mode} />
    </AdminPanel>
  );
}
