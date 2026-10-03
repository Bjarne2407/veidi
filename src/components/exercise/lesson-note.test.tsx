// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LessonNote } from "./lesson-note";

afterEach(cleanup);

function classes(lone?: boolean) {
  const { container } = render(
    lone === undefined ? (
      <LessonNote html="<p>Hi</p>" />
    ) : (
      <LessonNote html="<p>Hi</p>" lone={lone} />
    ),
  );
  return (container.firstElementChild as HTMLElement).className.split(/\s+/);
}

describe("lesson note", () => {
  it("renders the card's HTML", () => {
    const { container } = render(<LessonNote html="<p>Put <b>kas</b> in front.</p>" />);
    expect(container.querySelector("p b")?.textContent).toBe("kas");
  });

  it("is left-aligned with gap-5 and ink-2 text, never centred", () => {
    const c = classes();
    expect(c).toEqual(expect.arrayContaining(["text-left", "gap-5", "text-ink-2"]));
    expect(c).not.toContain("text-center");
  });

  it("sets a paragraph at text-lg and 1.45 when it shares its card", () => {
    const c = classes(false);
    expect(c).toEqual(expect.arrayContaining(["[&_p]:text-lg", "[&_p]:leading-[1.45]"]));
    expect(c).not.toContain("[&_p]:text-xl");
  });

  it("sets text-xl at 1.4 only on the lone paragraph", () => {
    const c = classes(true);
    expect(c).toEqual(expect.arrayContaining(["[&_p]:text-xl", "[&_p]:leading-[1.4]"]));
    expect(c).not.toContain("[&_p]:text-lg");
    expect(classes()).not.toContain("[&_p]:text-xl");
  });

  it("makes b ink and i ink, semibold and not italic", () => {
    const c = classes();
    expect(c).toEqual(
      expect.arrayContaining([
        "[&_b]:text-ink",
        "[&_i]:text-ink",
        "[&_i]:font-semibold",
        "[&_i]:not-italic",
      ]),
    );
  });

  it("styles a table as a full-width brand-soft card at text-base", () => {
    expect(classes()).toEqual(
      expect.arrayContaining([
        "[&_table]:w-full",
        "[&_table]:text-base",
        "[&_table]:bg-brand-soft",
        "[&_table]:rounded-md",
        "[&_table]:px-3",
      ]),
    );
  });

  it("styles cells left, top, py-3, with the first one ink and semibold and a hairline under every row but the last", () => {
    expect(classes()).toEqual(
      expect.arrayContaining([
        "[&_td]:text-left",
        "[&_td]:align-top",
        "[&_td]:py-3",
        "[&_td:not(:last-child)]:pr-2",
        "[&_td:first-child]:text-ink",
        "[&_td:first-child]:font-semibold",
        "[&_tr:not(:last-child)_td]:border-b",
        "[&_tr:not(:last-child)_td]:border-brand/25",
      ]),
    );
  });

  it("keeps the rules for .et, .arrow and .chip", () => {
    expect(classes()).toEqual(
      expect.arrayContaining(["[&_.et]:text-ink", "[&_.arrow]:text-brand", "[&_.chip]:bg-brand"]),
    );
  });
});
