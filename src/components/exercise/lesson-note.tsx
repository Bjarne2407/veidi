import { TrustedHtml } from "@/components/exercise/trusted-html";

interface LessonNoteProps {
  /** One card's HTML from content/ (see lesson-cards.ts). */
  html: string;
  /**
   * A single paragraph alone on its card: no title, no table, no pairs. Set one step larger.
   * The caller decides, because the title and the pairs are rendered outside this component.
   */
  lone?: boolean;
}

// The card's markup is styled from here: docs/plans/44-lesson-intro-mockup.html `.card`.
// The .et, .arrow and .chip rules are for the component fixture, no lesson uses them.
// The table's px-3 and the cells' pr-2 are one step under the mockup's 16 and 12 px: with those
// the six-cell table (u09-1) was wider than its card's text at 375 px (plan 44, step 3).
const BASE =
  "text-ink-2 grid gap-5 text-left [&_p]:m-0 [&_b]:text-ink [&_b]:font-bold " +
  "[&_i]:text-ink [&_i]:font-semibold [&_i]:not-italic " +
  "[&_.arrow]:text-brand [&_.arrow]:text-lg [&_.arrow]:leading-none " +
  "[&_.chip]:bg-brand [&_.chip]:text-brand-ink [&_.chip]:rounded-sm [&_.chip]:px-2 [&_.chip]:py-0.5 " +
  "[&_.et]:text-ink [&_.et]:text-lg [&_.et]:leading-snug [&_.et]:font-semibold md:[&_.et]:text-xl";

const PARAGRAPH = "[&_p]:text-lg [&_p]:leading-[1.45]";
const LONE_PARAGRAPH = "[&_p]:text-xl [&_p]:leading-[1.4]";

const TABLE =
  "[&_table]:w-full [&_table]:text-base [&_table]:bg-brand-soft [&_table]:rounded-md " +
  "[&_table]:border-separate [&_table]:border-spacing-0 [&_table]:px-3 [&_table]:py-0.5 " +
  "[&_td]:text-left [&_td]:align-top [&_td]:py-3 [&_td:not(:last-child)]:pr-2 " +
  "[&_td:first-child]:text-ink [&_td:first-child]:font-semibold " +
  "[&_tr:not(:last-child)_td]:border-b [&_tr:not(:last-child)_td]:border-brand/25";

export function LessonNote({ html, lone = false }: LessonNoteProps) {
  return (
    <TrustedHtml html={html} className={`${BASE} ${lone ? LONE_PARAGRAPH : PARAGRAPH} ${TABLE}`} />
  );
}
