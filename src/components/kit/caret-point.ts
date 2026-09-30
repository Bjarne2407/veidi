import type { Point } from "@/components/kit/penguin-logic";

let canvas: HTMLCanvasElement | null = null;

function textWidth(text: string, font: string): number {
  canvas ??= document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  ctx.font = font;
  return ctx.measureText(text).width;
}

/**
 * Screen point at the end of the typed text, for the penguin's eyes. The width is
 * measured with canvas in the input's font (last line only) and clamped to the box.
 * Text is centred in the answer box, so the end sits half the text width right of centre.
 */
export function caretPoint(el: HTMLInputElement | HTMLTextAreaElement): Point {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const scale = box.width / (el.offsetWidth || 1);
  const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const line = el.value.split("\n").pop() ?? "";
  const width = Math.min(el.clientWidth, textWidth(line, font)) * scale;
  return { x: box.left + box.width / 2 + width / 2, y: box.top + box.height / 2 };
}
