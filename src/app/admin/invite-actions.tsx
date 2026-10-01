"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "./send-admin-request";

export function InviteActions({ code, revoked }: { code: string; revoked: boolean }) {
  const router = useRouter();

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}/invite/${code}`);
  }

  async function revoke() {
    const res = await sendAdminRequest(
      router,
      `/api/admin/invites/${encodeURIComponent(code)}`,
      "DELETE",
    );
    if (res?.ok) router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="quiet"
        onClick={() => {
          void copy();
        }}
      >
        Copy link
      </Button>
      {revoked ? null : (
        <Button
          variant="quiet"
          onClick={() => {
            void revoke();
          }}
        >
          Revoke
        </Button>
      )}
    </div>
  );
}
