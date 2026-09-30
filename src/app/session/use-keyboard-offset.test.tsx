// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SessionShell } from "./session-shell";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("session shell", () => {
  it("lifts its bottom edge by the keyboard height and follows the visual viewport", () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 800);
    const { container } = render(<SessionShell>x</SessionShell>);
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.style.getPropertyValue("--kb-offset")).toBe("0px");
    act(() => {
      viewport.height = 480;
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(shell.style.getPropertyValue("--kb-offset")).toBe("320px");
  });
});
