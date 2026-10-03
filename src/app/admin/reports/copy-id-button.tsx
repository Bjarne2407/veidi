"use client";

import { useEffect, useRef, useState } from "react";

// Copies the id and reads "Copied" for two seconds.
export function CopyIdButton({ id }: { id: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
    } catch (error) {
      console.error("copying the item id failed: clipboard refused", error);
      return;
    }
    setIsCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setIsCopied(false);
    }, 2000);
  }

  return (
    <button
      type="button"
      onClick={() => {
        void copy();
      }}
      className="text-ink relative text-sm font-semibold whitespace-nowrap underline before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']"
    >
      {isCopied ? "Copied" : "Copy id"}
    </button>
  );
}
