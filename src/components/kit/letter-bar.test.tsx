// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { LetterBar } from "./letter-bar";

afterEach(cleanup);

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
        }}
        aria-label="answer"
      />
      <span data-testid="state">{value}</span>
      <LetterBar inputRef={ref} />
    </>
  );
}

function setup(initial: string, start: number, end = start) {
  render(<Harness initial={initial} />);
  const input = screen.getByLabelText<HTMLInputElement>("answer");
  input.focus();
  input.setSelectionRange(start, end);
  return input;
}

describe("LetterBar", () => {
  it("inserts the letter at the caret in the middle of a word", () => {
    const input = setup("kr", 1);
    fireEvent.click(screen.getByRole("button", { name: "Insert õ" }));
    expect(input.value).toBe("kõr");
    expect(screen.getByTestId("state").textContent).toBe("kõr");
  });

  it("replaces the selected text", () => {
    const input = setup("kaaru", 1, 3);
    fireEvent.click(screen.getByRole("button", { name: "Insert ä" }));
    expect(input.value).toBe("käru");
    expect(screen.getByTestId("state").textContent).toBe("käru");
  });

  it("puts the caret right after the inserted letter and keeps focus", () => {
    const input = setup("kr", 1);
    fireEvent.click(screen.getByRole("button", { name: "Insert ö" }));
    expect(input.selectionStart).toBe(2);
    expect(input.selectionEnd).toBe(2);
    expect(document.activeElement).toBe(input);
  });

  it("inserts several letters in a row at the moving caret", () => {
    const input = setup("", 0);
    fireEvent.click(screen.getByRole("button", { name: "Insert ü" }));
    fireEvent.click(screen.getByRole("button", { name: "Insert õ" }));
    expect(input.value).toBe("üõ");
  });

  it("does not take focus from the field on mouse down", () => {
    setup("kr", 1);
    const notPrevented = fireEvent.mouseDown(screen.getByRole("button", { name: "Insert ü" }));
    expect(notPrevented).toBe(false);
  });

  it("inserts š and ž at the caret", () => {
    const input = setup("Tau", 1);
    fireEvent.click(screen.getByRole("button", { name: "Insert š" }));
    expect(input.value).toBe("Tšau");
    expect(screen.getByTestId("state").textContent).toBe("Tšau");

    cleanup();
    const second = setup("oranid", 4);
    fireEvent.click(screen.getByRole("button", { name: "Insert ž" }));
    expect(second.value).toBe("oranžid");
    expect(screen.getByTestId("state").textContent).toBe("oranžid");
  });

  it("has a key for each of õ ä ö ü š ž, in that order", () => {
    render(<Harness initial="" />);
    const names = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Insert õ", "Insert ä", "Insert ö", "Insert ü", "Insert š", "Insert ž"]);
  });
});
