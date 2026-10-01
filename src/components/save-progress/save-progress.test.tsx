// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ERROR_COPY, type SaveResult } from "./copy";
import { SaveProgress, type SaveProgressProps } from "./save-progress";

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

afterEach(cleanup);

const OK: SaveResult = { ok: true };

function setup(over: Partial<SaveProgressProps> = {}) {
  const props: SaveProgressProps = {
    sendCode: vi.fn().mockResolvedValue(OK),
    verifyCode: vi.fn().mockResolvedValue(OK),
    onSaved: vi.fn(),
    notNowHref: "/",
    privacyHref: "/privacy",
    ...over,
  };
  render(<SaveProgress {...props} />);
  return props;
}

function emailField() {
  return screen.getByLabelText<HTMLInputElement>("Email");
}

async function sendTo(email: string) {
  fireEvent.change(emailField(), { target: { value: email } });
  await settled(() => {
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
  });
}

describe("SaveProgress", () => {
  it("sets the title at line-height 1.1 as in the mockup", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Keep your progress" }).className).toContain(
      "leading-[1.1]",
    );
  });

  it("starts on the email step as in the mockup", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Keep your progress" })).toBeTruthy();
    const field = emailField();
    expect(field.type).toBe("email");
    expect(field.getAttribute("autocomplete")).toBe("email");
    expect(field.placeholder).toBe("you@example.com");
    expect(screen.getByRole("link", { name: "Not now" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "How we use your email" }).getAttribute("href")).toBe(
      "/privacy",
    );
  });

  it("says what is saved without a count when none is known", () => {
    setup();
    expect(
      screen.getByText(
        "Your progress is saved on this device only. Add your email and it follows you to any phone, tablet or computer.",
      ),
    ).toBeTruthy();
  });

  it("counts the phrases when the count is known", () => {
    setup({ phraseCount: 6 });
    expect(
      screen.getByText(
        "Your first 6 phrases are saved on this device only. Add your email and they follow you to any phone, tablet or computer.",
      ),
    ).toBeTruthy();
  });

  it.each(["", "alex", "alex@"])("does not send to %j", async (email) => {
    const props = setup();
    await sendTo(email);
    expect(props.sendCode).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Keep your progress" })).toBeTruthy();
  });

  it("sends a code and moves to the code step", async () => {
    const props = setup();
    await sendTo(" alex@example.com ");
    expect(props.sendCode).toHaveBeenCalledWith("alex@example.com");
    expect(screen.getByRole("heading", { name: "Check your email" })).toBeTruthy();
    expect(screen.getByText(/We sent a 6-digit code to alex@example\.com\./)).toBeTruthy();
  });

  it.each(["rate-limited", "network", "unknown"] as const)(
    "stays on the email step and shows the %s message",
    async (kind) => {
      setup({ sendCode: vi.fn().mockResolvedValue({ ok: false, error: kind }) });
      await sendTo("alex@example.com");
      expect(screen.getByRole("alert").textContent).toBe(ERROR_COPY[kind]);
      expect(screen.getByRole("heading", { name: "Keep your progress" })).toBeTruthy();
    },
  );

  it("verifies the code for the address it was sent to, then calls onSaved", async () => {
    const props = setup();
    await sendTo("alex@example.com");
    await settled(() => {
      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "481516" } });
    });
    expect(props.verifyCode).toHaveBeenCalledWith("alex@example.com", "481516");
    expect(props.onSaved).toHaveBeenCalledTimes(1);
  });

  it("resends to the same address", async () => {
    vi.useFakeTimers();
    const props = setup();
    await sendTo("alex@example.com");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    await settled(() => {
      fireEvent.click(screen.getByRole("button", { name: "Send a new code" }));
    });
    expect(props.sendCode).toHaveBeenCalledTimes(2);
    expect(props.sendCode).toHaveBeenLastCalledWith("alex@example.com");
    vi.useRealTimers();
  });

  it.each(["Back", "Use a different email"])(
    "%s returns to the email step with the address kept",
    async (name) => {
      setup();
      await sendTo("alex@example.com");
      fireEvent.click(screen.getByRole("button", { name }));
      expect(screen.getByRole("heading", { name: "Keep your progress" })).toBeTruthy();
      expect(emailField().value).toBe("alex@example.com");
    },
  );
});
