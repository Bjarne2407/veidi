"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "../send-admin-request";

const FIELD =
  "min-h-11 min-w-0 rounded-md border-2 border-rule bg-transparent px-3.5 py-2 text-base text-ink placeholder:text-ink-3 outline-none focus:border-brand";

function UsesField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <div className="flex items-center gap-3">
      <input
        className={`${FIELD} lg:w-18`}
        aria-label="Max uses"
        type="number"
        inputMode="numeric"
        min={1}
        max={1000}
        step={1}
        value={value}
        required
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <span className="text-ink-2 text-sm">uses</span>
    </div>
  );
}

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
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3 lg:flex-row lg:items-center"
    >
      <input
        className={`${FIELD} lg:flex-1`}
        aria-label="Label"
        placeholder="Label, for example Uni course"
        value={label}
        maxLength={100}
        required
        onChange={(event) => {
          setLabel(event.target.value);
        }}
      />
      <UsesField value={maxUses} onChange={setMaxUses} />
      <Button type="submit" variant="accent" disabled={isSending}>
        Create invite
      </Button>
    </form>
  );
}
