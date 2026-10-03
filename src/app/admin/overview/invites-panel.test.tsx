// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { InvitesPanel } from "./invites-panel";

afterEach(cleanup);

describe("InvitesPanel", () => {
  it("shows label and uses, adds full when used up, and links to new invite", () => {
    render(
      <InvitesPanel
        invites={[
          { id: "a", label: "Uni course", uses: 3, maxUses: 10 },
          { id: "b", label: "Friends", uses: 5, maxUses: 5 },
        ]}
      />,
    );
    expect(screen.getByText("Uni course")).toBeTruthy();
    expect(screen.getByText("3 of 10")).toBeTruthy();
    expect(screen.getByText("5 of 5, full")).toBeTruthy();
    expect(screen.getByRole("link", { name: "New invite" }).getAttribute("href")).toBe(
      "/admin/invites",
    );
  });

  it("fills each bar to its share", () => {
    const { container } = render(
      <InvitesPanel invites={[{ id: "a", label: "x", uses: 1, maxUses: 4 }]} />,
    );
    expect(container.querySelector<HTMLElement>("[data-tone]")?.style.width).toBe("25%");
  });

  it("renders the panel with no rows when there are no invites", () => {
    render(<InvitesPanel invites={[]} />);
    expect(screen.getByRole("heading", { name: "Invites" })).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});
