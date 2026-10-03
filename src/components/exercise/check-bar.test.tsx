// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CheckBar } from "./check-bar";

afterEach(cleanup);

function setup() {
  const inputRef = createRef<HTMLInputElement>();
  const onCheck = vi.fn();
  render(
    <>
      <input ref={inputRef} aria-label="answer" />
      <CheckBar inputRef={inputRef} disabled={false} onCheck={onCheck} />
    </>,
  );
  return { onCheck };
}

describe("check bar", () => {
  it("hides the letter bar on coarse pointers and keeps its keys in the DOM", () => {
    setup();
    const key = screen.getByRole("button", { name: "Insert õ" });
    expect(key.closest(".pointer-coarse\\:hidden")).not.toBeNull();
  });

  it("inserts a letter at the caret where the bar shows", () => {
    setup();
    const field = screen.getByLabelText<HTMLInputElement>("answer");
    field.focus();
    fireEvent.click(screen.getByRole("button", { name: "Insert õ" }));
    expect(field.value).toBe("õ");
  });

  it("keeps Check on the right when the letter bar is hidden", () => {
    setup();
    expect(screen.getByRole("button", { name: "Check" }).classList).toContain("md:ml-auto");
  });

  it("keeps Check outside the hidden wrapper", () => {
    const { onCheck } = setup();
    const check = screen.getByRole("button", { name: "Check" });
    expect(check.closest(".pointer-coarse\\:hidden")).toBeNull();
    fireEvent.click(check);
    expect(onCheck).toHaveBeenCalledOnce();
  });
});

describe("check bar focus", () => {
  it("keeps focus in the field when a disabled Check is pressed", () => {
    const inputRef = createRef<HTMLInputElement>();
    render(
      <>
        <input ref={inputRef} aria-label="answer" />
        <CheckBar inputRef={inputRef} disabled onCheck={vi.fn()} />
      </>,
    );
    inputRef.current?.focus();
    expect(document.activeElement).toBe(inputRef.current);
    const notPrevented = fireEvent.mouseDown(screen.getByRole("button", { name: "Check" }));
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(inputRef.current);
  });
});
