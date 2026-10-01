"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "./send-admin-request";

export function InviteActions({ code, revoked }: { code: string; revoked: boolean }) {
  const router = useRouter();
  const [isRevoking, setIsRevoking] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/invite/${code}`);
    } catch (error) {
      console.error(`copying the invite link for ${code} failed: clipboard refused`, error);
    }
  }

  async function revoke() {
    setIsRevoking(true);
    try {
      const res = await sendAdminRequest(
        router,
        `/api/admin/invites/${encodeURIComponent(code)}`,
        "DELETE",
      );
      if (res?.ok) router.refresh();
    } finally {
      setIsRevoking(false);
    }
  }

  return (
    <div className="-ml-5 flex flex-wrap gap-2">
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
          disabled={isRevoking}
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
