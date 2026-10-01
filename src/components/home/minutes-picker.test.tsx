// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_MINUTES, type Minutes, MinutesPicker } from "./minutes-picker";

afterEach(cleanup);

describe("MinutesPicker", () => {
  it("defaults to 10 minutes", () => {
    expect(DEFAULT_MINUTES).toBe(10);
  });

  it("names each radio in words", () => {
    render(<MinutesPicker value={10} onChange={vi.fn()} label="Usual length" />);
    const names = screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"));
    expect(names).toEqual(["5 minutes", "10 minutes", "15 minutes", "Open, no limit"]);
  });

  it("moves focus to 15 and keeps one tab stop after ArrowRight from 10", () => {
    function Controlled() {
      const [v, setV] = useState<Minutes>(10);
      return <MinutesPicker value={v} onChange={setV} label="Usual length" />;
    }
    render(<Controlled />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "10 minutes" }), { key: "ArrowRight" });
    const fifteen = screen.getByRole("radio", { name: "15 minutes" });
    expect(document.activeElement).toBe(fifteen);
    expect(fifteen.getAttribute("aria-checked")).toBe("true");
    const stops = screen.getAllByRole("radio").filter((r) => r.tabIndex === 0);
    expect(stops).toEqual([fifteen]);
  });

  it("shows the value it is given as selected", () => {
    render(<MinutesPicker value={10} onChange={vi.fn()} label="How long today?" />);
    expect(screen.getByRole("radiogroup", { name: "How long today?" })).toBeTruthy();
    const checked = screen.getAllByRole("radio").filter((r) => r.ariaChecked === "true");
    expect(checked).toHaveLength(1);
    expect(checked[0]?.textContent).toBe("10min");
  });

  it("does not fade the small line of the selected option", () => {
    render(<MinutesPicker value={10} onChange={vi.fn()} label="Usual length" />);
    const checked = screen.getAllByRole("radio").filter((r) => r.ariaChecked === "true");
    const small = checked[0]?.querySelector("small");
    expect(small).toBeTruthy();
    expect(small?.className).not.toMatch(/opacity/);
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
