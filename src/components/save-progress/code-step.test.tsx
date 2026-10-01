// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CodeStep, type CodeStepProps } from "./code-step";
import { ERROR_COPY, type SaveErrorKind, type SaveResult } from "./copy";

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const OK: SaveResult = { ok: true };

function setup(over: Partial<CodeStepProps> = {}) {
  const props: CodeStepProps = {
    email: "alex@example.com",
    verifyCode: vi.fn().mockResolvedValue(OK),
    resend: vi.fn().mockResolvedValue(OK),
    onSaved: vi.fn(),
    onBack: vi.fn(),
    ...over,
  };
  render(<CodeStep {...props} />);
  const input = screen.getByLabelText<HTMLInputElement>("6-digit code");
  return { props, input };
}

function boxes() {
  return screen.getAllByTestId("code-box").map((b) => b.textContent);
}

function note() {
  return document.querySelector("[aria-live]")?.textContent;
}

function type(input: HTMLInputElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

function paste(input: HTMLInputElement, text: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => text } });
}

describe("CodeStep", () => {
  it("is one numeric one-time-code input, focused, with the address in the sub-line", () => {
    const { input } = setup();
    expect(input.getAttribute("autocomplete")).toBe("one-time-code");
    expect(input.getAttribute("inputmode")).toBe("numeric");
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole("heading", { name: "Check your email" })).toBeTruthy();
    expect(
      screen.getByText("We sent a 6-digit code to alex@example.com. It works for 10 minutes."),
    ).toBeTruthy();
    expect(note()).toBe("Type the code, it checks itself.");
  });

  it("draws each typed digit in its box and checks once on the sixth", async () => {
    const { props, input } = setup();
    for (const v of ["4", "48", "481", "4815", "48151"]) type(input, v);
    expect(boxes()).toEqual(["4", "8", "1", "5", "1", ""]);
    expect(props.verifyCode).not.toHaveBeenCalled();
    await settled(() => {
      type(input, "481516");
    });
    expect(props.verifyCode).toHaveBeenCalledTimes(1);
    expect(props.verifyCode).toHaveBeenCalledWith("481516");
  });

  it("calls onSaved and says so when the code is accepted", async () => {
    const { props, input } = setup();
    await settled(() => {
      type(input, "481516");
    });
    expect(props.onSaved).toHaveBeenCalledTimes(1);
    expect(note()).toBe("Saved. Your progress now follows you.");
  });

  it("ignores anything that is not a digit", () => {
    const { props, input } = setup();
    type(input, "4a8 -1");
    expect(input.value).toBe("481");
    expect(boxes().slice(0, 4)).toEqual(["4", "8", "1", ""]);
    expect(props.verifyCode).not.toHaveBeenCalled();
  });

  it("backspace removes the last digit", () => {
    const { input } = setup();
    type(input, "481");
    type(input, "48");
    expect(boxes().slice(0, 3)).toEqual(["4", "8", ""]);
  });

  it.each(["481516", "481 516", "481-516", " 481516\n"])(
    "fills and checks a pasted %j",
    async (text) => {
      const { props, input } = setup();
      await settled(() => {
        paste(input, text);
      });
      expect(boxes()).toEqual(["4", "8", "1", "5", "1", "6"]);
      expect(props.verifyCode).toHaveBeenCalledTimes(1);
      expect(props.verifyCode).toHaveBeenCalledWith("481516");
    },
  );

  it("adds a short paste to the digits already typed", () => {
    const { props, input } = setup();
    type(input, "48");
    paste(input, "15");
    expect(input.value).toBe("4815");
    expect(props.verifyCode).not.toHaveBeenCalled();
  });

  it.each<SaveErrorKind>([
    "wrong",
    "expired",
    "too-many-tries",
    "signup-closed",
    "network",
    "unknown",
  ])("shows the %s message, clears the boxes and keeps focus", async (kind) => {
    const { input } = setup({
      verifyCode: vi.fn().mockResolvedValue({ ok: false, error: kind }),
    });
    await settled(() => {
      type(input, "000000");
    });
    expect(note()).toBe(ERROR_COPY[kind]);
    expect(input.value).toBe("");
    expect(boxes().every((b) => b === "")).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it("says the check failed, not that the connection is gone, on an unknown error", async () => {
    const { input } = setup({
      verifyCode: vi.fn().mockResolvedValue({ ok: false, error: "unknown" }),
    });
    await settled(() => {
      type(input, "000000");
    });
    expect(note()).toBe("That didn't work. Try again in a moment.");
  });

  it("goes back to the hint once the learner types again", async () => {
    const { input } = setup({
      verifyCode: vi.fn().mockResolvedValue({ ok: false, error: "wrong" }),
    });
    await settled(() => {
      type(input, "000000");
    });
    type(input, "4");
    expect(note()).toBe("Type the code, it checks itself.");
  });

  it("counts down before a new code can be sent, then resends", async () => {
    vi.useFakeTimers();
    const { props } = setup();
    const wait = screen.getByRole("button", { name: "Send a new code in 1:00" });
    expect(wait.hasAttribute("disabled")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(18_000);
    });
    expect(screen.getByRole("button", { name: "Send a new code in 0:42" })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(42_000);
    });
    const resend = screen.getByRole("button", { name: "Send a new code" });
    expect(resend.hasAttribute("disabled")).toBe(false);
    await settled(() => {
      fireEvent.click(resend);
    });
    expect(props.resend).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Send a new code in 1:00" })).toBeTruthy();
  });

  it("shows a failed resend in the note and lets the learner try again", async () => {
    vi.useFakeTimers();
    setup({ resend: vi.fn().mockResolvedValue({ ok: false, error: "rate-limited" }) });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send a new code" }));
    });
    expect(note()).toBe(ERROR_COPY["rate-limited"]);
    expect(screen.getByRole("button", { name: "Send a new code" })).toBeTruthy();
  });

  it.each<SaveErrorKind>(["expired", "too-many-tries"])(
    "allows a new code right away after %s",
    async (kind) => {
      const { input } = setup({
        verifyCode: vi.fn().mockResolvedValue({ ok: false, error: kind }),
      });
      await settled(() => {
        type(input, "000000");
      });
      expect(screen.getByRole("button", { name: "Send a new code" }).hasAttribute("disabled")).toBe(
        false,
      );
    },
  );

  it.each(["Back", "Use a different email"])("%s returns to the email step", (name) => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
