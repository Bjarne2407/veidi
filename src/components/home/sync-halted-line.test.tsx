// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SyncHaltedLine, SyncStateContext } from "./sync-halted-line";

afterEach(cleanup);

describe("the sync halted line", () => {
  it("says the progress is not saved and links to log in when halted", () => {
    render(
      <SyncStateContext value="halted">
        <SyncHaltedLine />
      </SyncStateContext>,
    );
    const line = screen.getByRole("status");
    expect(line.textContent).toBe("Not saved. Log in again to keep your progress.Log in");
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it.each(["idle", "syncing", "retrying"] as const)("shows nothing while %s", (state) => {
    render(
      <SyncStateContext value={state}>
        <SyncHaltedLine />
      </SyncStateContext>,
    );
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows nothing without a provider", () => {
    render(<SyncHaltedLine />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});
