"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { LOG_OUT_COPY } from "./copy";

export interface LogOutDialogProps {
  open: boolean;
  /** Stay: Escape, the scrim and the Stay button all ask for this. */
  onClose: () => void;
  /** How many unsent answers to name; none (or 0) shows the sentence without a count. */
  answers: number | undefined;
  /** Logs out. Resolves true once signed out, false when it failed (the dialog then closes). */
  onConfirm: () => Promise<boolean>;
  /** Portalled content leaves the theme wrapper; pass the theme to carry it along. */
  theme?: "light" | "dark" | undefined;
}

// Same look as the kit Dialog (src/components/ui/dialog.tsx).
const BACKDROP =
  "fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0";
const POPUP =
  "bg-paper text-ink fixed top-1/2 left-1/2 flex w-[min(480px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-lg p-6 transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:-translate-y-[46%] data-ending-style:opacity-0 data-starting-style:-translate-y-[46%] data-starting-style:opacity-0 md:p-8";

function bodyFor(answers: number | undefined): string {
  if (answers === undefined || answers <= 0) return LOG_OUT_COPY.bodyUnknown;
  if (answers === 1) return LOG_OUT_COPY.bodyOne;
  return LOG_OUT_COPY.bodyMany.replace("{n}", String(answers));
}

/** Busy while logging out: nothing closes the dialog then. */
function useConfirm(onClose: () => void, onConfirm: () => Promise<boolean>) {
  const [busy, setBusy] = useState(false);

  const stay = () => {
    if (busy) return;
    onClose();
  };

  const confirm = () => {
    if (busy) return;
    setBusy(true);
    void onConfirm().then((loggedOut) => {
      // On success the page is replaced; stay busy until it is.
      if (loggedOut) return;
      setBusy(false);
      onClose();
    });
  };

  return { busy, stay, confirm };
}

/**
 * "Log out?" with the count of answers that are not saved yet. Controlled, built on the
 * base Dialog with the kit Dialog's look. The safe choice, Stay, is the big button and
 * gets focus; logging out anyway is red like the settings row.
 */
export function LogOutDialog({ open, onClose, answers, onConfirm, theme }: LogOutDialogProps) {
  const stayRef = useRef<HTMLButtonElement>(null);
  const { busy, stay, confirm } = useConfirm(onClose, onConfirm);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) stay();
      }}
      disablePointerDismissal={busy}
    >
      <Dialog.Portal>
        <Dialog.Backdrop data-theme={theme} className={BACKDROP} />
        <Dialog.Popup data-theme={theme} initialFocus={stayRef} aria-busy={busy} className={POPUP}>
          <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">
            {LOG_OUT_COPY.title}
          </Dialog.Title>
          <Dialog.Description className="text-ink-2">{bodyFor(answers)}</Dialog.Description>
          <div className="mt-3 flex flex-col gap-3">
            <Button ref={stayRef} variant="accent" full disabled={busy} onClick={stay}>
              {LOG_OUT_COPY.cancel}
            </Button>
            <Button
              variant="quiet"
              full
              disabled={busy}
              className="text-wrong font-semibold"
              onClick={confirm}
            >
              {LOG_OUT_COPY.confirm}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
