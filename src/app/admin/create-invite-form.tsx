"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "./send-admin-request";

const FIELD =
  "min-h-11 w-full rounded-btn border border-rule bg-paper px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function CreateInviteForm() {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [maxUses, setMaxUses] = useState("1");

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const res = await sendAdminRequest(router, "/api/admin/invites", "POST", {
      label,
      maxUses: Number(maxUses),
    });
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
      <Button type="submit" variant="accent">
        Create invite
      </Button>
    </form>
  );
}
