// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InstallSheet } from "./install-sheet";

afterEach(cleanup);

describe("InstallSheet", () => {
  it("shows nothing while closed", () => {
    render(<InstallSheet open={false} onGotIt={vi.fn()} onNotNow={vi.fn()} />);
    expect(screen.queryByText("Put Veidi on your home screen")).toBeNull();
  });

  it("shows the title and the three steps when open", () => {
    render(<InstallSheet open onGotIt={vi.fn()} onNotNow={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Put Veidi on your home screen" })).toBeTruthy();
    expect(screen.getByText(/one tap away/)).toBeTruthy();
    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    expect(steps[0]?.textContent).toBe("Tap Share in Safari's bar below");
    expect(steps[1]?.textContent).toBe("Scroll down, tap Add to Home Screen");
    expect(steps[2]?.textContent).toBe("Tap Add. The penguin is on your home screen.");
  });

  it("calls onNotNow once and never onGotIt when Escape is pressed", () => {
    const onGotIt = vi.fn();
    const onNotNow = vi.fn();
    render(<InstallSheet open onGotIt={onGotIt} onNotNow={onNotNow} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onNotNow).toHaveBeenCalledTimes(1);
    expect(onGotIt).not.toHaveBeenCalled();
  });

  it("fires Got it and Not now", () => {
    const onGotIt = vi.fn();
    const onNotNow = vi.fn();
    render(<InstallSheet open onGotIt={onGotIt} onNotNow={onNotNow} />);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(onGotIt).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onNotNow).toHaveBeenCalledTimes(1);
  });

  it("opens and closes as the parent flips open", async () => {
    const props = { onGotIt: vi.fn(), onNotNow: vi.fn() };
    const { rerender } = render(<InstallSheet open={false} {...props} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<InstallSheet open {...props} />);
    expect(await screen.findByRole("dialog")).toBeTruthy();
    rerender(<InstallSheet open={false} {...props} />);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
