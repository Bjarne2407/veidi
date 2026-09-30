"use client";

import { LeaveSessionSheet } from "@/components/exercise/leave-session-sheet";
import { Button } from "@/components/ui/button";

const noop = () => undefined;

/** Client wrapper so the server page can pass callbacks. Open the sheet from its button. */
export function LeaveSessionSheetDemo({ theme }: { theme: "light" | "dark" }) {
  return (
    <LeaveSessionSheet
      theme={theme}
      trigger={<Button>End the session</Button>}
      minutes={6}
      onEnd={noop}
    />
  );
}
