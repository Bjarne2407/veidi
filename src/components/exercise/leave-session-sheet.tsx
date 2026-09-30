"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ReactElement } from "react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

interface LeaveSessionSheetProps {
  /** The element that opens the sheet, e.g. the top bar's close button. */
  trigger: ReactElement;
  /** Whole minutes spent so far. */
  minutes: number;
  /** "End session": the learner leaves. The sheet closes too. */
  onEnd: () => void;
  /** "Keep going": the sheet closes. Escape and the scrim close it without this. */
  onStay?: () => void;
  theme?: "light" | "dark";
}

/** "End the session?" The big button is the safe choice. */
export function LeaveSessionSheet({
  trigger,
  minutes,
  onEnd,
  onStay,
  theme,
}: LeaveSessionSheetProps) {
  return (
    <Sheet
      trigger={trigger}
      title="End the session?"
      description={`You're ${minutes === 1 ? "1 minute" : `${String(minutes)} minutes`} in. Everything you answered is saved, and today still counts for your streak.`}
      {...(theme ? { theme } : {})}
    >
      <div className="mt-3 flex flex-col gap-3">
        <Dialog.Close render={<Button variant="accent" full onClick={onStay} />}>
          Keep going
        </Dialog.Close>
        <Dialog.Close render={<Button variant="quiet" full onClick={onEnd} />}>
          End session
        </Dialog.Close>
      </div>
    </Sheet>
  );
}
