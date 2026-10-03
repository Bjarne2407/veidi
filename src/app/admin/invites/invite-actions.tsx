"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { sendAdminRequest } from "../send-admin-request";

// Text buttons with a 44px hit area around the drawn size.
const ACTION =
  "text-ink relative text-sm font-semibold whitespace-nowrap underline before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] disabled:opacity-35";

const FEEDBACK_MS = 2000;

interface Props {
  code: string;
  revoked: boolean;
  peopleId: string;
  peopleOpen: boolean;
  onTogglePeople: () => void;
}

function useCopyLink(code: string) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  async function copyLink() {
    let next: "copied" | "failed" = "copied";
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/invite/${code}`);
    } catch (error) {
      console.error(`copying the invite link failed: clipboard refused`, error);
      next = "failed";
    }
    setCopy(next);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopy("idle");
    }, FEEDBACK_MS);
  }

  return { copy, copyLink };
}

export function InviteActions({ code, revoked, peopleId, peopleOpen, onTogglePeople }: Props) {
  const router = useRouter();
  const [isRevoking, setIsRevoking] = useState(false);
  const { copy, copyLink } = useCopyLink(code);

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
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end">
      {revoked ? null : (
        <>
          <button
            type="button"
            className={ACTION}
            onClick={() => {
              void copyLink();
            }}
          >
            {copy === "copied" ? "Copied" : copy === "failed" ? "Copy failed" : "Copy link"}
          </button>
          <button
            type="button"
            className={ACTION}
            disabled={isRevoking}
            onClick={() => {
              void revoke();
            }}
          >
            Revoke
          </button>
        </>
      )}
      <button
        type="button"
        className={ACTION}
        aria-expanded={peopleOpen}
        aria-controls={peopleId}
        onClick={onTogglePeople}
      >
        {peopleOpen ? "Hide people" : "Show people"}
      </button>
    </div>
  );
}
