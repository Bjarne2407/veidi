// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./button";
import { Dialog } from "./dialog";
import { Sheet } from "./sheet";

afterEach(cleanup);

describe("Button", () => {
  it("renders disabled", () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("Sheet", () => {
  it("opens from its trigger and closes on Escape", async () => {
    render(
      <Sheet trigger={<Button>Open</Button>} title="End the session?">
        body
      </Sheet>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog", { name: "End the session?" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});

describe("Sheet controlled", () => {
  it("follows open and reports close requests without a trigger", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Sheet open={false} onOpenChange={onOpenChange} title="Controlled">
        body
      </Sheet>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(
      <Sheet open onOpenChange={onOpenChange} title="Controlled">
        body
      </Sheet>,
    );
    const dialog = await screen.findByRole("dialog", { name: "Controlled" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
    // Parent did not flip `open`, so it stays open.
    expect(screen.getByRole("dialog", { name: "Controlled" })).toBeTruthy();
    rerender(
      <Sheet open={false} onOpenChange={onOpenChange} title="Controlled">
        body
      </Sheet>,
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});

describe("Dialog", () => {
  it("opens from its trigger with its name and closes on Escape", async () => {
    render(
      <Dialog trigger={<Button>Open</Button>} title="Report a mistake">
        body
      </Dialog>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog", { name: "Report a mistake" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
