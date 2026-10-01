"use client";

import { cn } from "cn";
import { useRef } from "react";

import { PenguinArt, type PenguinArtProps } from "@/components/kit/penguin-art";
import { useBlink } from "@/components/kit/use-blink";
import { type CaretRef, type GlanceRequest, useLiveEyes } from "@/components/kit/use-live-eyes";
import { type PenguinWord, usePenguinTaps } from "@/components/kit/use-penguin-taps";
import { useReducedMotion } from "@/components/kit/use-reduced-motion";

export interface LivePenguinProps extends Omit<PenguinArtProps, "ref"> {
  /** Eyes follow the end of the typed text while this input has focus. */
  caretRef?: CaretRef;
  /**
   * Ask for a look at `target` (a placed tile, say). Pass a new object with
   * `at: performance.now()` each time; it counts for 600 ms.
   */
  glance?: GlanceRequest;
  /** Taps cycle through these. The penguin is a button only if there are words or `onTap`. */
  words?: readonly PenguinWord[];
  onTap?: (word: PenguinWord) => void;
  /** Five taps within 1.6 s. Not called under reduced motion, where the flower stays put. */
  onFlowerDrop?: () => void;
  /** Taps do nothing and the penguin is not a button, e.g. while the feedback sheet is open. */
  quiet?: boolean;
}

const BOING = { a: "pg-boing-a", b: "pg-boing-b" };
const BUBBLE =
  "bg-ink text-paper pointer-events-none absolute bottom-[calc(100%-4px)] left-1/2 z-10 " +
  "-translate-x-1/2 rounded-md px-3.5 pt-2 pb-2 text-center text-lg leading-tight " +
  "font-bold w-max max-w-[calc(100vw-2rem)] after:absolute after:top-full after:left-1/2 after:-ml-[7px] " +
  "after:border-[7px] after:border-transparent after:border-t-ink after:content-['']";

const BUTTON =
  "inline-flex rounded-md [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function buttonProps(
  tappable: boolean,
  title: string | undefined,
  taps: ReturnType<typeof usePenguinTaps>,
) {
  if (!tappable) return { disabled: true, "aria-hidden": true, tabIndex: -1, className: BUTTON };
  return {
    "aria-label": title ?? "Penguin",
    onClick: taps.tap,
    className: cn(BUTTON, "cursor-pointer", taps.boing && BOING[taps.boing]),
  };
}

/** Client half of `<Penguin alive />`. Import `Penguin`, not this. */
export function LivePenguin(props: LivePenguinProps) {
  const { caretRef, glance, words = [], onTap, onFlowerDrop, quiet, ...art } = props;
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  useLiveEyes(svgRef, { caretRef, glance, reduced });
  useBlink(svgRef, reduced);
  const taps = usePenguinTaps({ words, onTap, onFlowerDrop, reduced });
  const tappable = !quiet && (words.length > 0 || onTap !== undefined);

  const drawing = (
    <PenguinArt
      {...art}
      title={tappable ? undefined : art.title}
      ref={svgRef}
      className={cn(art.className, "pg-live")}
    />
  );

  return (
    <span className={cn("relative inline-flex", taps.dropping && "pg-drop")}>
      {/* One tree shape whether tappable or not, so the svg is never remounted
          and the eye and blink hooks keep their node. Inert: disabled, out of the tab
          order and hidden from assistive tech, so no button is exposed; the name moves to the
          sibling below. */}
      <button type="button" {...buttonProps(tappable, art.title, taps)}>
        {drawing}
      </button>
      {!tappable && art.title && <span role="img" aria-label={art.title} className="sr-only" />}
      {/* Always mounted so screen readers announce the text when it arrives. */}
      <span
        role="status"
        className={taps.bubble ? cn(BUBBLE, !reduced && "pg-say") : "absolute bottom-full left-1/2"}
      >
        {taps.bubble && (
          <>
            {taps.bubble.et}
            <small className="block text-xs font-normal opacity-75">{taps.bubble.en}</small>
          </>
        )}
      </span>
    </span>
  );
}
