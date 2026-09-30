"use client";

import { Button } from "@/components/ui/button";

/** Stands in for the session summary until step 4 wires SessionSummary in. */
export function SummaryPlaceholder({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-(--w-reading) flex-col justify-center gap-6 px-4 py-8 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Session complete</h1>
      <Button variant="accent" full onClick={onContinue}>
        Continue
      </Button>
    </div>
  );
}
