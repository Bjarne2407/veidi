"use client";

import { useState } from "react";

import { ReportSheet } from "@/components/report/report-sheet";
import { SettingsTapRow } from "@/components/settings/settings-tap-row";

/** "Report a mistake" as a settings row. The sheet is controlled: the row is a plain button. */
export function ReportRow() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingsTapRow
        label="Report a mistake"
        onClick={() => {
          setOpen(true);
        }}
      />
      <ReportSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
