"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "../send-admin-request";

const FIELD =
  "min-h-11 w-full rounded-md border-2 border-rule bg-transparent px-3.5 py-2 text-base text-ink outline-none focus:border-brand";

export function CreateInviteForm() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [isSending, setIsSending] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;
    setIsSending(true);
    let res: Response | null;
    try {
      res = await sendAdminRequest(router, "/api/admin/invites", "POST", {
        label,
        maxUses: Number(maxUses),
      });
    } finally {
      setIsSending(false);
    }
    if (!res?.ok) return;
    setLabel("");
    setMaxUses("1");
    router.refresh();
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-ink-2">
        Label
        <input
          className={FIELD}
          value={label}
          maxLength={100}
          required
          onChange={(event) => {
            setLabel(event.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-ink-2">
        Max uses
        <input
          className={FIELD}
          type="number"
          inputMode="numeric"
          min={1}
          max={1000}
          step={1}
          value={maxUses}
          required
          onChange={(event) => {
            setMaxUses(event.target.value);
          }}
        />
      </label>
      <Button type="submit" variant="accent" disabled={isSending}>
        Create invite
      </Button>
    </form>
  );
}
