"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Switch } from "@/components/kit/switch";
import { Button } from "@/components/ui/button";
import type { SignupMode } from "@/contracts/api";

import { sendAdminRequest } from "./send-admin-request";

// On means public sign-up, off means invite only. Turning it on asks first.
export function AccessSwitch({ mode }: { mode: SignupMode }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);

  async function change(isPublic: boolean) {
    const res = await sendAdminRequest(router, "/api/admin/access", "PUT", {
      signupMode: isPublic ? "public" : "invite",
    });
    if (res?.ok) router.refresh();
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink font-semibold">{mode === "public" ? "Public" : "Invite only"}</span>
      <Switch
        label="Anyone can sign up"
        className="bg-paper-2"
        checked={mode === "public"}
        onChange={(next) => {
          if (next) setAsking(true);
          else void change(false);
        }}
      />
      <Dialog.Root open={asking} onOpenChange={setAsking}>
        <Dialog.Portal>
          <Dialog.Backdrop className="bg-scrim fixed inset-0 transition-opacity duration-(--dur) ease-(--ease-out) data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="bg-paper text-ink fixed top-1/2 left-1/2 flex w-[min(480px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-lg p-6 transition-[transform,opacity] duration-(--dur) ease-(--ease-out) data-ending-style:-translate-y-[46%] data-ending-style:opacity-0 data-starting-style:-translate-y-[46%] data-starting-style:opacity-0 md:p-8">
            <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">
              Let anyone sign up?
            </Dialog.Title>
            <Dialog.Description className="text-ink-2">
              Everyone with the address can start, without an invite link.
            </Dialog.Description>
            <div className="flex justify-end gap-2">
              <Dialog.Close render={<Button variant="quiet" />}>Cancel</Dialog.Close>
              <Button
                variant="accent"
                onClick={() => {
                  setAsking(false);
                  void change(true);
                }}
              >
                Turn on
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
