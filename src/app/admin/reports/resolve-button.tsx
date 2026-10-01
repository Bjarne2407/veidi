"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

import { sendAdminRequest } from "../send-admin-request";

export function ResolveButton({ id }: { id: string }) {
  const router = useRouter();

  async function resolve() {
    const res = await sendAdminRequest(
      router,
      `/api/admin/reports/${encodeURIComponent(id)}`,
      "PATCH",
      { isResolved: true },
    );
    if (res?.ok) router.refresh();
  }

  return (
    <Button
      variant="quiet"
      onClick={() => {
        void resolve();
      }}
    >
      Mark resolved
    </Button>
  );
}
