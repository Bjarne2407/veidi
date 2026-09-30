"use client";

import type { ReactNode } from "react";

import { HomeIcon } from "@/components/home/home-icon";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export interface InstallSheetProps {
  open: boolean;
  onGotIt: () => void;
  onNotNow: () => void;
}

const STEPS: readonly { icon: "share" | "plusSq" | "check"; text: ReactNode }[] = [
  {
    icon: "share",
    text: (
      <>
        Tap <b>Share</b> in Safari&apos;s bar below
      </>
    ),
  },
  {
    icon: "plusSq",
    text: (
      <>
        Scroll down, tap <b>Add to Home Screen</b>
      </>
    ),
  },
  {
    icon: "check",
    text: (
      <>
        Tap <b>Add</b>. The penguin is on your home screen.
      </>
    ),
  },
];

/** The iPhone Safari install sheet. Controlled: the kit Sheet with no trigger. */
export function InstallSheet({ open, onGotIt, onNotNow }: InstallSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onNotNow();
      }}
      title="Put Veidi on your home screen"
      description="It opens full screen like an app, and tomorrow's session is one tap away."
    >
      <ol className="m-0 my-2 grid list-none gap-2 p-0">
        {STEPS.map((s) => (
          <li
            key={s.icon}
            className="bg-paper-2 flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm"
          >
            <span className="bg-paper text-brand grid size-9 flex-none place-items-center rounded-sm">
              <HomeIcon name={s.icon} />
            </span>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>
      <div className="grid gap-1">
        <Button variant="primary" full onClick={onGotIt}>
          Got it
        </Button>
        <Button variant="quiet" full onClick={onNotNow}>
          Not now
        </Button>
      </div>
    </Sheet>
  );
}
