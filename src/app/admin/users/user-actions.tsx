"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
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
const MENU_POPUP =
  "bg-paper border-rule grid min-w-[150px] rounded-sm border p-1 outline-none transition-opacity duration-(--dur-fast) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0";
const MENU_ITEM =
  "flex min-h-11 cursor-default items-center rounded-lg px-2.5 text-left text-sm font-semibold outline-none data-highlighted:bg-paper-2";
const TITLE = "text-xl font-bold tracking-[-0.01em] break-words";

export interface UserActionsProps {
  id: string;
  /** Email or "Guest": the button's name and the confirm title. */
  name: string;
  isBanned: boolean;
}

export function UserActions({ id, name, isBanned }: UserActionsProps) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const url = `/api/admin/users/${encodeURIComponent(id)}`;

  async function send(method: "PATCH" | "DELETE", body?: unknown) {
    setIsSending(true);
    try {
      const res = await sendAdminRequest(router, url, method, body);
      if (res?.ok) router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          aria-label={`Actions for ${name}`}
          className="text-ink-3 hover:bg-paper-3 hover:text-ink data-popup-open:bg-paper-3 data-popup-open:text-ink relative size-8 rounded-lg font-bold tracking-[1px] before:absolute before:-inset-1.5 before:content-['']"
        >
          ···
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={4}>
            <Menu.Popup className={MENU_POPUP}>
              <Menu.Item
                className={MENU_ITEM}
                disabled={isSending}
                onClick={() => {
                  void send("PATCH", { isBanned: !isBanned });
                }}
              >
                {isBanned ? "Unban" : "Ban"}
              </Menu.Item>
              <Menu.Item
                className={`${MENU_ITEM} text-wrong`}
                onClick={() => {
                  setIsAsking(true);
                }}
              >
                Delete…
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <DeleteDialog
        name={name}
        isOpen={isAsking}
        isSending={isSending}
        onOpenChange={setIsAsking}
        onDelete={() => {
          void send("DELETE");
        }}
      />
    </>
  );
}

function DeleteDialog({
  name,
  isOpen,
  isSending,
  onOpenChange,
  onDelete,
}: {
  name: string;
  isOpen: boolean;
  isSending: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDelete: () => void;
}) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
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
              onClick={onDelete}
            >
              Delete
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
