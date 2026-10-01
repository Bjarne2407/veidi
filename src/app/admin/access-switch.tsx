"use client";

import { useRouter } from "next/navigation";

import { Switch } from "@/components/kit/switch";
import type { SignupMode } from "@/contracts/api";

import { sendAdminRequest } from "./send-admin-request";

// On means public sign-up, off means invite only.
export function AccessSwitch({ mode }: { mode: SignupMode }) {
  const router = useRouter();

  async function change(isPublic: boolean) {
    const res = await sendAdminRequest(router, "/api/admin/access", "PUT", {
      signupMode: isPublic ? "public" : "invite",
    });
    if (res?.ok) router.refresh();
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink">{mode === "public" ? "Public" : "Invite only"}</span>
      <Switch label="Public" checked={mode === "public"} onChange={(next) => void change(next)} />
    </div>
  );
}
