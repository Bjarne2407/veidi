// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOG_OUT_COPY } from "./copy";
import { LogOutDialog, type LogOutDialogProps } from "./log-out-dialog";

afterEach(cleanup);

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

function setup(over: Partial<LogOutDialogProps> = {}) {
  const props: LogOutDialogProps = {
    open: true,
    onClose: vi.fn(),
    answers: 3,
    onConfirm: vi.fn().mockResolvedValue(false),
    ...over,
  };
  render(<LogOutDialog {...props} />);
  return props;
}

const stay = () => screen.getByRole("button", { name: LOG_OUT_COPY.cancel });
const confirm = () => screen.getByRole("button", { name: LOG_OUT_COPY.confirm });
const body = () => screen.getByRole("dialog").textContent;

describe("LogOutDialog", () => {
  it("shows the title, the count of unsent answers and both buttons, with focus on Stay", async () => {
    setup({ answers: 5 });
    expect(screen.getByRole("dialog", { name: LOG_OUT_COPY.title })).toBeTruthy();
    expect(body()).toContain(LOG_OUT_COPY.bodyMany.replace("{n}", "5"));
    expect(confirm()).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(stay());
    });
  });

  it("names one answer in the singular", () => {
    setup({ answers: 1 });
    expect(body()).toContain("1 answer isn't saved yet. If you log out now, it will be lost.");
    expect(body()).not.toContain("answers aren't");
  });

  it("names two answers in the plural", () => {
    setup({ answers: 2 });
    expect(body()).toContain("2 answers aren't saved yet. If you log out now, they will be lost.");
  });

  it.each([undefined, 0])("shows the sentence without a count for answers %s", (answers) => {
    setup({ answers });
    expect(body()).toContain(
      "Some answers may not be saved yet. If you log out now, they will be lost.",
    );
    expect(body()).not.toMatch(/\d/);
  });

  it("renders nothing when closed", () => {
    setup({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Stay asks to close and does not log out", () => {
    const props = setup();
    fireEvent.click(stay());
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("Escape is Stay", () => {
    const props = setup();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("confirms once, disables both buttons and ignores Escape and Stay while logging out", () => {
    const props = setup({ onConfirm: vi.fn(() => new Promise<boolean>(() => undefined)) });
    fireEvent.click(confirm());
    fireEvent.click(confirm());
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(confirm().hasAttribute("disabled")).toBe(true);
    expect(stay().hasAttribute("disabled")).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(stay());
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closes and enables the buttons again when logging out fails", async () => {
    const props = setup({ onConfirm: vi.fn().mockResolvedValue(false) });
    await settled(() => {
      fireEvent.click(confirm());
    });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(confirm().hasAttribute("disabled")).toBe(false);
    expect(stay().hasAttribute("disabled")).toBe(false);
  });

  it("stays busy and does not close after a successful log out while the page is replaced", async () => {
    const props = setup({ onConfirm: vi.fn().mockResolvedValue(true) });
    await settled(() => {
      fireEvent.click(confirm());
    });
    expect(props.onClose).not.toHaveBeenCalled();
    expect(confirm().hasAttribute("disabled")).toBe(true);
    expect(stay().hasAttribute("disabled")).toBe(true);
  });

  it("uses the agreed copy", () => {
    expect(LOG_OUT_COPY).toEqual({
      title: "Log out?",
      bodyOne: "1 answer isn't saved yet. If you log out now, it will be lost.",
      bodyMany: "{n} answers aren't saved yet. If you log out now, they will be lost.",
      bodyUnknown: "Some answers may not be saved yet. If you log out now, they will be lost.",
      confirm: "Log out anyway",
      cancel: "Stay",
      offline: "Logging out needs a connection. Try again when you're online.",
    });
  });
});
