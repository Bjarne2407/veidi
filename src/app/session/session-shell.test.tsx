// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SessionShell } from "./session-shell";

afterEach(cleanup);

describe("session shell gestures", () => {
  it("calls onGesture once for each pointerdown, pointerup, click and keydown inside", () => {
    const onGesture = vi.fn();
    render(
      <SessionShell onGesture={onGesture}>
        <button type="button">child</button>
      </SessionShell>,
    );
    const child = screen.getByRole("button");
    fireEvent.pointerDown(child);
    expect(onGesture).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(child);
    expect(onGesture).toHaveBeenCalledTimes(2);
    fireEvent.click(child);
    expect(onGesture).toHaveBeenCalledTimes(3);
    fireEvent.keyDown(child, { key: "a" });
    expect(onGesture).toHaveBeenCalledTimes(4);
  });
});
