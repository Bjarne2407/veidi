// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MinutesPicker } from "./minutes-picker";

afterEach(cleanup);

describe("MinutesPicker", () => {
  it("shows the value it is given as selected", () => {
    render(<MinutesPicker value={10} onChange={vi.fn()} label="How long today?" />);
    expect(screen.getByRole("radiogroup", { name: "How long today?" })).toBeTruthy();
    const checked = screen.getAllByRole("radio").filter((r) => r.ariaChecked === "true");
    expect(checked).toHaveLength(1);
    expect(checked[0]?.textContent).toBe("10min");
  });

  it("calls onChange with 15 when 15 is clicked", () => {
    const onChange = vi.fn();
    render(<MinutesPicker value={10} onChange={onChange} label="Usual length" />);
    fireEvent.click(screen.getByRole("radio", { name: /^15/ }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(15);
  });

  it("moves to 15 with the right arrow key from 10", () => {
    const onChange = vi.fn();
    render(<MinutesPicker value={10} onChange={onChange} label="Usual length" />);
    fireEvent.keyDown(screen.getByRole("radio", { name: /^10/ }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(15);
  });

  it("wraps from open to 5 and from 5 to open", () => {
    const onChange = vi.fn();
    render(<MinutesPicker value="open" onChange={onChange} label="Usual length" />);
    fireEvent.keyDown(screen.getByRole("radio", { name: /^Open/ }), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("radio", { name: /^5/ }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenNthCalledWith(1, 5);
    expect(onChange).toHaveBeenNthCalledWith(2, "open");
  });
});
