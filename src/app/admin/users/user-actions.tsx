"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "../send-admin-request";

// Same look as the kit Dialog (src/components/ui/dialog.tsx), except the title breaks
// long words: an email has no break point and would run off the popup on a phone.
const BACKDROP =
  "fixed inset-0 bg-scrim transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0";
const POPUP =
  "bg-paper text-ink fixed top-1/2 left-1/2 flex w-[min(480px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-lg p-6 transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:-translate-y-[46%] data-ending-style:opacity-0 data-starting-style:-translate-y-[46%] data-starting-style:opacity-0 md:p-8";
const TITLE = "text-xl font-bold tracking-[-0.01em] break-words";

export interface UserActionsProps {
  id: string;
  /** Label or email, for the confirm title. */
  name: string;
  isBanned: boolean;
}

export function UserActions({ id, name, isBanned }: UserActionsProps) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const url = `/api/admin/users/${encodeURIComponent(id)}`;

  async function setBanned() {
    setIsSending(true);
    try {
      const res = await sendAdminRequest(router, url, "PATCH", { isBanned: !isBanned });
      if (res?.ok) router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  async function remove() {
    setIsSending(true);
    try {
      const res = await sendAdminRequest(router, url, "DELETE");
      if (res?.ok) router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="-ml-5 flex flex-wrap gap-2">
      <Button
        variant="quiet"
        disabled={isSending}
        onClick={() => {
          void setBanned();
        }}
      >
        {isBanned ? "Unban" : "Ban"}
      </Button>
      <Dialog.Root>
        <Dialog.Trigger render={<Button variant="quiet" />}>Delete</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className={BACKDROP} />
          <Dialog.Popup className={POPUP}>
            <Dialog.Title className={TITLE}>{`Delete ${name}?`}</Dialog.Title>
            <div className="mt-3 flex flex-col gap-3">
              <Dialog.Close render={<Button variant="accent" full />}>Cancel</Dialog.Close>
              <Button
                variant="quiet"
                full
                disabled={isSending}
                className="text-wrong font-semibold"
                onClick={() => {
                  void remove();
                }}
              >
                Delete
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
