import { type RefObject, useEffect, useRef } from "react";

import { caretPoint } from "@/components/kit/caret-point";
import { pickTarget, type Point, pupilOffset } from "@/components/kit/penguin-logic";
import { type LoopFrame, registerLivePenguin } from "@/components/kit/penguin-loop";

export type CaretRef = RefObject<HTMLInputElement | HTMLTextAreaElement | null>;

/** A look the app asks for, e.g. at a tile just placed. `at` is `performance.now()`. */
export interface GlanceRequest {
  target: Element | null;
  at: number;
}

interface EyeOptions {
  caretRef?: CaretRef | undefined;
  glance?: GlanceRequest | undefined;
  reduced: boolean;
}

const ZERO: Point = { x: 0, y: 0 };

function centre(el: Element): Point {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function focusedCaret(caretRef: CaretRef | undefined) {
  const input = caretRef?.current;
  return input && document.activeElement === input ? input : null;
}

function offsetFor(svg: Element, frame: LoopFrame, opts: EyeOptions): Point {
  const input = focusedCaret(opts.caretRef);
  const glanceTarget = opts.glance?.target ?? null;
  const target = pickTarget(
    {
      glance:
        glanceTarget && opts.glance
          ? { at: opts.glance.at, point: () => centre(glanceTarget) }
          : null,
      caret: input ? () => caretPoint(input) : null,
      pointer: frame.pointer,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      idle: opts.reduced ? ZERO : frame.idle,
    },
    frame.now,
  );
  if (target.source === "idle") return target.offset;
  const r = svg.getBoundingClientRect();
  const eye = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.385 };
  return pupilOffset(target.point, eye, r.width);
}

/** Registers the svg with the shared loop, which moves its pupils every frame. */
export function useLiveEyes(svgRef: RefObject<SVGSVGElement | null>, options: EyeOptions) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    return registerLivePenguin({
      svg,
      frame: (frame) => {
        const pupils = svg.querySelector<SVGGElement>(".pg-pupils");
        if (!pupils) return;
        const { x, y } = offsetFor(svg, frame, latest.current);
        pupils.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      },
    });
  }, [svgRef]);
}
