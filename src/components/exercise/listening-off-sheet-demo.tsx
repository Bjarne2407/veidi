"use client";

import { useState } from "react";

import { ListeningOffSheet } from "@/components/exercise/listening-off-sheet";
import { Button } from "@/components/ui/button";

/** Client wrapper so the server page can show the sheet. Open it from its button. */
export function ListeningOffSheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Can&apos;t listen now
      </Button>
      <ListeningOffSheet
        open={open}
        onContinue={() => {
          setOpen(false);
        }}
      />
    </>
  );
}
