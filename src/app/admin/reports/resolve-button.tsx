"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "../send-admin-request";

export function ResolveButton({ id }: { id: string }) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);

  async function resolve() {
    setIsSending(true);
    try {
      const res = await sendAdminRequest(
        router,
        `/api/admin/reports/${encodeURIComponent(id)}`,
        "PATCH",
        { isResolved: true },
      );
      if (res?.ok) router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Button
      variant="quiet"
      disabled={isSending}
      onClick={() => {
        void resolve();
      }}
    >
      Mark resolved
    </Button>
  );
}
