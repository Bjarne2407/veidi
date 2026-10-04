// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InviteWithMembers } from "@/server/admin/access";

import { InviteList } from "./invite-list";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const erasmus: InviteWithMembers = {
  code: "k3x9",
  label: "Erasmus group",
  maxUses: 5,
  uses: 2,
  revokedAt: null,
  createdAt: "2026-10-14T23:30:00.000Z",
  members: [
    { id: "u-1", email: "anna@example.com", joinedAt: "2026-05-03T10:00:00.000Z" },
    { id: "u-2", email: null, joinedAt: "2026-05-04T10:00:00.000Z" },
  ],
};
const empty: InviteWithMembers = {
  ...erasmus,
  code: "z7",
  label: "Uni course",
  uses: 0,
  maxUses: 10,
  members: [],
};

function rowOf(label: string) {
  const row = screen.getByText(label).closest("tr");
  if (!row) throw new Error("no row");
  return within(row);
}

describe("InviteList", () => {
  it("writes September as Sep in the created and joined dates", async () => {
    const sept: InviteWithMembers = {
      ...erasmus,
      createdAt: "2026-09-30T10:00:00.000Z",
      members: [{ id: "u-9", email: "eva@example.com", joinedAt: "2026-09-02T10:00:00.000Z" }],
    };
    render(<InviteList invites={[sept]} />);
    const row = within(await screen.findByText("Erasmus group").then((e) => e.closest("tr")!));
    expect(row.getByText("30 Sep")).toBeTruthy();
    fireEvent.click(row.getByRole("button", { name: "Show people" }));
    expect(screen.getByText("joined 2 Sep")).toBeTruthy();
  });

  it("shows label, used line, created day and status in one row", async () => {
    render(<InviteList invites={[erasmus]} />);
    const row = within(await screen.findByText("Erasmus group").then((e) => e.closest("tr")!));
    expect(row.getByText("2 of 5")).toBeTruthy();
    expect(row.getByText("14 Oct")).toBeTruthy();
    expect(row.getByText("Active")).toBeTruthy();
    expect(row.getByRole("button", { name: "Copy link" })).toBeTruthy();
    expect(row.getByRole("button", { name: "Revoke" })).toBeTruthy();
  });

  it.each([
    [1, 10, "Active"],
    [9, 10, "Almost full"],
    [10, 10, "Full"],
  ])("shows %i of %i as %s", async (uses, maxUses, label) => {
    render(<InviteList invites={[{ ...erasmus, uses, maxUses }]} />);
    expect(await screen.findByText(label)).toBeTruthy();
    expect(screen.getByText(`${uses} of ${maxUses}`)).toBeTruthy();
  });

  it("keeps Copy link and Revoke on a full invite", async () => {
    render(<InviteList invites={[{ ...erasmus, uses: 5 }]} />);
    await screen.findByText("Full");
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revoke" })).toBeTruthy();
  });

  it("gives a revoked invite only Show people", async () => {
    render(<InviteList invites={[{ ...erasmus, revokedAt: "2026-05-05T10:00:00.000Z" }]} />);
    expect(await screen.findByText("Revoked")).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Show people"]);
  });

  it("keeps the column headers for screen readers below lg", () => {
    render(<InviteList invites={[erasmus]} />);
    const thead = document.querySelector("thead")!;
    expect(thead.className).toContain("sr-only");
    expect(thead.className).toContain("lg:not-sr-only");
    expect(thead.className).not.toContain("hidden");
  });

  it("sets the person's email in semibold ink and the join date lighter", async () => {
    render(<InviteList invites={[erasmus]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Show people" }));
    expect(screen.getByText("anna@example.com").className).toContain("font-semibold");
    expect(screen.getByText("Guest").className).toContain("text-ink");
    expect(screen.getByText("joined 3 May").className).toContain("text-ink-3");
  });

  it("opens people oldest first under the invite and closes them again", async () => {
    render(<InviteList invites={[erasmus]} />);
    const button = await screen.findByRole("button", { name: "Show people" });
    fireEvent.click(button);
    const people = document.getElementById(button.getAttribute("aria-controls") ?? "")!;
    expect(people.tagName).toBe("TR");
    expect(people.querySelector("td")?.getAttribute("colspan")).toBe("5");
    const items = within(people).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      "anna@example.comjoined 3 May",
      "Guestjoined 4 May",
    ]);
    expect(button.textContent).toBe("Hide people");
    fireEvent.click(button);
    expect(screen.queryByText("anna@example.com")).toBeNull();
    expect(button.textContent).toBe("Show people");
  });

  it("keeps two invites open at once and says Nobody yet for an unused one", async () => {
    render(<InviteList invites={[erasmus, empty]} />);
    await screen.findByText("Uni course");
    fireEvent.click(rowOf("Erasmus group").getByRole("button", { name: "Show people" }));
    fireEvent.click(rowOf("Uni course").getByRole("button", { name: "Show people" }));
    expect(screen.getByText("anna@example.com")).toBeTruthy();
    expect(screen.getByText("Nobody yet.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Hide people" })).toHaveLength(2);
  });

  it("renders an email as text, not markup", async () => {
    const email = "<b>x</b>@example.com";
    render(
      <InviteList
        invites={[{ ...erasmus, members: [{ id: "u", email, joinedAt: erasmus.createdAt }] }]}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Show people" }));
    expect(screen.getByText(email)).toBeTruthy();
  });

  it("says No invites yet. in place of the table", async () => {
    render(<InviteList invites={[]} />);
    expect(await screen.findByText("No invites yet.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
