"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog as ConfirmDialog } from "@/components/ui/dialog";

import { sendAdminRequest } from "../send-admin-request";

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
      <ConfirmDialog trigger={<Button variant="quiet">Delete</Button>} title={`Delete ${name}?`}>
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
      </ConfirmDialog>
    </div>
  );
}
