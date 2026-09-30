// One shared `pointermove` listener and one rAF loop for every live penguin.
// The first penguin to register starts both, the last one to leave stops both.
import { type IdleState, nextIdle, type PointerState } from "@/components/kit/penguin-logic";

export interface LoopFrame {
  now: number;
  pointer: PointerState | null;
  idle: IdleState["offset"];
}

export interface LiveHandle {
  svg: Element;
  frame: (frame: LoopFrame) => void;
}

const handles = new Set<LiveHandle>();
const hidden = new WeakSet<Element>();
let pointer: PointerState | null = null;
let idle: IdleState = { offset: { x: 0, y: 0 }, next: 0 };
let raf = 0;
let observer: IntersectionObserver | null = null;

function onPointerMove(e: PointerEvent) {
  pointer = { x: e.clientX, y: e.clientY, at: performance.now() };
}

function tick() {
  const now = performance.now();
  idle = nextIdle(idle, now, Math.random);
  for (const handle of handles) {
    if (!hidden.has(handle.svg)) handle.frame({ now, pointer, idle: idle.offset });
  }
  raf = requestAnimationFrame(tick);
}

function start() {
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) hidden.delete(entry.target);
        else hidden.add(entry.target);
      }
    });
  }
  raf = requestAnimationFrame(tick);
}

function stop() {
  window.removeEventListener("pointermove", onPointerMove);
  cancelAnimationFrame(raf);
  observer?.disconnect();
  observer = null;
  pointer = null;
  idle = { offset: { x: 0, y: 0 }, next: 0 };
}

/** Adds a live penguin to the loop. Returns the function that removes it. */
export function registerLivePenguin(handle: LiveHandle): () => void {
  if (handles.size === 0) start();
  handles.add(handle);
  observer?.observe(handle.svg);
  return () => {
    handles.delete(handle);
    hidden.delete(handle.svg);
    observer?.unobserve(handle.svg);
    if (handles.size === 0) stop();
  };
}
