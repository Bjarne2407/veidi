"use client";

import { type ReactNode, useState } from "react";

import { PhraseRow } from "@/components/exercise/phrase-row";
import { useClip } from "@/components/kit/use-clip";
import type { Item } from "@/contracts/content";

interface PhraseListProps {
  items: readonly Item[];
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  /** The report control of a row, rendered in the open row only. */
  renderReport?: ((item: Item) => ReactNode) | undefined;
}

/** The lesson's phrases: one row open at a time, one clip at a time. */
export function PhraseList({ items, audio, renderReport }: PhraseListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { playing, play } = useClip();
  return (
    <ul aria-label="Phrases" className="grid gap-2">
      {items.map((item) => {
        const src = audio[item.et];
        const open = openId === item.id;
        return (
          <PhraseRow
            key={item.id}
            et={item.et}
            en={item.en}
            audioSrc={src}
            open={open}
            playMode={src !== undefined && playing?.src === src ? playing.mode : null}
            onTap={() => {
              setOpenId(item.id);
              if (src) play(src, "normal");
            }}
            onSlow={() => {
              if (src) play(src, "slow");
            }}
            report={open ? renderReport?.(item) : undefined}
          />
        );
      })}
    </ul>
  );
}
