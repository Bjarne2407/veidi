"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

import { HomeIcon } from "@/components/home/home-icon";
import { Button } from "@/components/ui/button";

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

/**
 * The iPhone Safari install sheet. Controlled. Built on the base Dialog with the kit
 * Sheet's look, because the kit Sheet only opens from its own trigger.
 */
export function InstallSheet({ open, onGotIt, onNotNow }: InstallSheetProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onNotNow();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="bg-paper text-ink fixed inset-x-0 bottom-0 mx-auto flex max-h-[calc(100dvh-24px)] w-full flex-col gap-3 overflow-y-auto rounded-t-lg px-6 pt-6 pb-[34px] transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:translate-y-[40%] data-ending-style:opacity-40 data-starting-style:translate-y-[40%] data-starting-style:opacity-40 md:max-w-(--w-tablet) md:pb-8">
          <div aria-hidden className="bg-rule mx-auto -mt-2.5 mb-1 h-[5px] w-10 rounded-full" />
          <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">
            Put Veidi on your home screen
          </Dialog.Title>
          <Dialog.Description className="text-ink-2">
            It opens full screen like an app, and tomorrow&apos;s session is one tap away.
          </Dialog.Description>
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
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
