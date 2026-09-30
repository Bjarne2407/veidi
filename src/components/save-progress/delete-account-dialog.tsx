"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { DELETE_ACCOUNT_COPY } from "./copy";

export interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Deletes the account. Resolves true once it is gone. */
  onConfirm: () => Promise<boolean>;
  /** Portalled content leaves the theme wrapper; pass the theme to carry it along. */
  theme?: "light" | "dark" | undefined;
}

// Same look as the kit Dialog (src/components/ui/dialog.tsx).
const BACKDROP =
  "fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0";
const POPUP =
  "bg-paper text-ink fixed top-1/2 left-1/2 flex w-[min(480px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-lg p-6 transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:-translate-y-[46%] data-ending-style:opacity-0 data-starting-style:-translate-y-[46%] data-starting-style:opacity-0 md:p-8";

/** Busy while deleting (nothing closes the dialog then), failed after a false. */
function useConfirm(onOpenChange: (open: boolean) => void, onConfirm: () => Promise<boolean>) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const change = (next: boolean) => {
    // No way out while the delete is running: Esc, scrim and Cancel all wait.
    if (busy) return;
    if (!next) setFailed(false);
    onOpenChange(next);
  };

  const confirm = () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    void onConfirm().then((deleted) => {
      // On success the page is replaced; stay busy until it is.
      if (deleted) return;
      setBusy(false);
      setFailed(true);
    });
  };

  return { busy, failed, change, confirm };
}

/**
 * "Delete your account?" Controlled, so it is built on the base Dialog with the kit
 * Dialog's look (the kit Dialog only opens from its own trigger). The safe choice,
 * Cancel, is the big button and gets focus; the delete is red like the settings row.
 */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  onConfirm,
  theme,
}: DeleteAccountDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { busy, failed, change, confirm } = useConfirm(onOpenChange, onConfirm);

  return (
    <Dialog.Root open={open} onOpenChange={change} disablePointerDismissal={busy}>
      <Dialog.Portal>
        <Dialog.Backdrop data-theme={theme} className={BACKDROP} />
        <Dialog.Popup
          data-theme={theme}
          initialFocus={cancelRef}
          aria-busy={busy}
          className={POPUP}
        >
          <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">
            {DELETE_ACCOUNT_COPY.title}
          </Dialog.Title>
          <Dialog.Description className="text-ink-2">{DELETE_ACCOUNT_COPY.body}</Dialog.Description>
          {failed ? (
            <p role="alert" className="text-wrong m-0 text-sm">
              {DELETE_ACCOUNT_COPY.error}
            </p>
          ) : null}
          <div className="mt-3 flex flex-col gap-3">
            <Button
              ref={cancelRef}
              variant="accent"
              full
              disabled={busy}
              onClick={() => {
                change(false);
              }}
            >
              {DELETE_ACCOUNT_COPY.cancel}
            </Button>
            <Button
              variant="quiet"
              full
              disabled={busy}
              className="text-wrong font-semibold"
              onClick={confirm}
            >
              {DELETE_ACCOUNT_COPY.confirm}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
