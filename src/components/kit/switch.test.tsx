// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Switch } from "./switch";

afterEach(cleanup);

const sw = () => screen.getByRole("switch", { name: "Sounds" });

describe("Switch", () => {
  it("toggles aria-checked and reports the new value on click", () => {
    const onChange = vi.fn();
    render(<Switch label="Sounds" onChange={onChange} />);
    expect(sw().getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw());
    expect(sw().getAttribute("aria-checked")).toBe("true");
    expect(onChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(sw());
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("toggles on Space", () => {
    const onChange = vi.fn();
    render(<Switch label="Sounds" onChange={onChange} />);
    sw().focus();
    fireEvent.keyDown(sw(), { key: " " });
    fireEvent.keyUp(sw(), { key: " " });
    expect(sw().getAttribute("aria-checked")).toBe("true");
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("follows the checked prop when controlled", () => {
    const { rerender } = render(<Switch label="Sounds" checked={false} />);
    fireEvent.click(sw());
    expect(sw().getAttribute("aria-checked")).toBe("false");
    rerender(<Switch label="Sounds" checked />);
    expect(sw().getAttribute("aria-checked")).toBe("true");
  });

  it("toggles when the label text is clicked", () => {
    const onChange = vi.fn();
    render(
      <Switch label="Sounds" onChange={onChange}>
        Sounds row text
      </Switch>,
    );
    fireEvent.click(screen.getByText("Sounds row text"));
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("ignores clicks when disabled", () => {
    const onChange = vi.fn();
    render(<Switch label="Sounds" disabled onChange={onChange} />);
    fireEvent.click(sw());
    expect(onChange).not.toHaveBeenCalled();
  });
});
