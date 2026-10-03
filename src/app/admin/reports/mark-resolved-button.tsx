"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { sendAdminRequest } from "../send-admin-request";

// Resolves every report of the group, one request each, then refreshes once. A failed request
// does not stop the refresh: the page then shows what is still open.
export function MarkResolvedButton({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);

  async function resolve() {
    setIsSending(true);
    try {
      await Promise.all(
        ids.map((id) =>
          sendAdminRequest(router, `/api/admin/reports/${encodeURIComponent(id)}`, "PATCH", {
            isResolved: true,
          }),
        ),
      );
      router.refresh();
    } finally {
      setIsSending(false);
    }
  }

  return (
    <button
      type="button"
      disabled={isSending}
      onClick={() => {
        void resolve();
      }}
      className="bg-brand text-brand-ink rounded-sm relative px-3.5 py-2 text-sm font-semibold whitespace-nowrap before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] disabled:opacity-60"
    >
      Mark resolved
    </button>
  );
}
