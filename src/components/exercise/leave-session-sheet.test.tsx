// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";

import { LeaveSessionSheet } from "./leave-session-sheet";

afterEach(cleanup);

async function openSheet(minutes = 6) {
  const onEnd = vi.fn();
  const onStay = vi.fn();
  render(
    <LeaveSessionSheet
      trigger={<Button>Open</Button>}
      minutes={minutes}
      onEnd={onEnd}
      onStay={onStay}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const dialog = await screen.findByRole("dialog", { name: "End the session?" });
  return { dialog, onEnd, onStay };
}

const gone = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

describe("leave session sheet", () => {
  it("asks whether to end the session and says how long the learner has been at it", async () => {
    const { dialog } = await openSheet();
    expect(
      within(dialog).getByText(
        "You're 6 minutes in. Everything you answered is saved, and today still counts for your streak.",
      ),
    ).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Keep going" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "End session" })).toBeTruthy();
  });

  it("says 1 minute in the singular", async () => {
    const { dialog } = await openSheet(1);
    expect(
      within(dialog).getByText(
        "You're 1 minute in. Everything you answered is saved, and today still counts for your streak.",
      ),
    ).toBeTruthy();
  });

  it("closes and calls onStay from Keep going", async () => {
    const { dialog, onEnd, onStay } = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep going" }));
    await gone();
    expect(onStay).toHaveBeenCalledOnce();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("closes and calls onEnd from End session", async () => {
    const { dialog, onEnd, onStay } = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "End session" }));
    await gone();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onStay).not.toHaveBeenCalled();
  });

  it("closes on Escape without calling either action", async () => {
    const { dialog, onEnd, onStay } = await openSheet();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await gone();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onStay).not.toHaveBeenCalled();
  });
});
