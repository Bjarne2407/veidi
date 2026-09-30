// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DELETE_ACCOUNT_COPY } from "./copy";
import { DeleteAccountDialog, type DeleteAccountDialogProps } from "./delete-account-dialog";

afterEach(cleanup);

/** Fires an event inside act and lets the handler's promise settle. */
async function settled(fire: () => void) {
  await act(async () => {
    fire();
    await Promise.resolve();
  });
}

function setup(over: Partial<DeleteAccountDialogProps> = {}) {
  const props: DeleteAccountDialogProps = {
    open: true,
    onOpenChange: vi.fn(),
    onConfirm: vi.fn().mockResolvedValue(false),
    ...over,
  };
  render(<DeleteAccountDialog {...props} />);
  return props;
}

const cancel = () => screen.getByRole("button", { name: "Cancel" });
const confirm = () => screen.getByRole("button", { name: "Delete my account" });

describe("DeleteAccountDialog", () => {
  it("shows the title, body and both buttons, with focus on Cancel", async () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    expect(dialog.textContent).toContain(
      "Your progress, settings and reports are removed right away. This can't be undone.",
    );
    expect(confirm()).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(cancel());
    });
  });

  it("renders nothing when closed", () => {
    setup({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Cancel asks to close", () => {
    const props = setup();
    fireEvent.click(cancel());
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Escape asks to close", () => {
    const props = setup();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("confirms once, disables both buttons and ignores Escape while deleting", () => {
    const props = setup({ onConfirm: vi.fn(() => new Promise<boolean>(() => undefined)) });
    fireEvent.click(confirm());
    fireEvent.click(confirm());
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(confirm().hasAttribute("disabled")).toBe(true);
    expect(cancel().hasAttribute("disabled")).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("shows the error in an alert and stays open when deleting fails", async () => {
    const props = setup({ onConfirm: vi.fn().mockResolvedValue(false) });
    expect(screen.queryByRole("alert")).toBeNull();
    await settled(() => {
      fireEvent.click(confirm());
    });
    expect(screen.getByRole("alert").textContent).toBe(
      "Your account wasn't deleted. Check your connection and try again.",
    );
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(confirm().hasAttribute("disabled")).toBe(false);
  });

  it("stays busy after a successful delete while the page is replaced", async () => {
    setup({ onConfirm: vi.fn().mockResolvedValue(true) });
    await settled(() => {
      fireEvent.click(confirm());
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(confirm().hasAttribute("disabled")).toBe(true);
  });

  it("uses the agreed copy", () => {
    expect(DELETE_ACCOUNT_COPY).toEqual({
      title: "Delete your account?",
      body: "Your progress, settings and reports are removed right away. This can't be undone.",
      confirm: "Delete my account",
      cancel: "Cancel",
      error: "Your account wasn't deleted. Check your connection and try again.",
    });
  });
});
