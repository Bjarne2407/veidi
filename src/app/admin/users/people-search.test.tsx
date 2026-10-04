// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANNA, BO, GUEST, IDLE, NOW } from "./test-users";
import { UserList } from "./user-list";

// The rows load through next/dynamic in the page; here they render at once, and user-list.test.tsx
// proves the dynamic load.
vi.mock("next/dynamic", async () => {
  const { UserRows } = await import("./user-rows");
  return { default: () => UserRows };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const USERS = [IDLE, GUEST, BO, ANNA];

function setup() {
  render(<UserList users={USERS} now={NOW} />);
}
function tableNames() {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]?.textContent);
}
function phoneRows() {
  return within(screen.getByRole("list")).getAllByRole("listitem");
}
function search(text: string) {
  fireEvent.change(screen.getByRole("searchbox", { name: "Search email or invite" }), {
    target: { value: text },
  });
}
function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("People search and filter", () => {
  it("shows the counts over the whole list in the control and keeps them while searching", () => {
    setup();
    for (const name of ["All 4", "Saved 3", "Guests 1", "Banned 1"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    search("anna");
    expect(screen.getByRole("button", { name: "All 4" })).toBeTruthy();
    expect(tableNames()).toEqual(["anna@example.com"]);
  });

  it("finds a search in the middle of an email in the table and the phone rows", () => {
    setup();
    search("DLE@exa");
    expect(tableNames()).toEqual(["idle@example.com"]);
    expect(phoneRows()).toHaveLength(1);
    expect(phoneRows()[0]?.textContent).toContain("idle@example.com");
  });

  it("finds a search on an invite label", () => {
    setup();
    search("from work");
    expect(tableNames()).toEqual(["anna@example.com"]);
    search("librar");
    expect(tableNames()).toEqual(["Guest"]);
  });

  it("combines the search with Guests", () => {
    setup();
    press("Guests 1");
    expect(tableNames()).toEqual(["Guest"]);
    search("example");
    expect(screen.getByText("No one matches.", { selector: "td" })).toBeTruthy();
    search("lib");
    expect(tableNames()).toEqual(["Guest"]);
    expect(screen.getByRole("button", { name: "Guests 1" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("filters Banned", () => {
    setup();
    press("Banned 1");
    expect(tableNames()).toEqual(["bo@example.comBanned"]);
  });

  it("says No one matches. once in the table and once in the phone list", () => {
    setup();
    search("zzz");
    const cell = screen.getByText("No one matches.", { selector: "td" });
    expect(cell.getAttribute("colspan")).toBe("10");
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);
    const items = phoneRows();
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toBe("No one matches.");
  });

  it("lists the phone rows by Last active with the strip, the menu and the Banned tag", () => {
    setup();
    const rows = phoneRows();
    expect(rows.map((r) => r.firstElementChild?.textContent)).toEqual([
      "anna@example.comToday",
      "bo@example.comBannedYesterday",
      "Guest5 days ago",
      "idle@example.comNever",
    ]);
    const bo = rows[1];
    expect(
      bo && within(bo).getByRole("button", { name: "Actions for bo@example.com" }),
    ).toBeTruthy();
    expect(bo?.querySelectorAll("[aria-hidden] > *").length).toBe(30);
  });

  it("keeps the phone list free of a table and puts the name line before the strip", () => {
    setup();
    const row = phoneRows()[0];
    const [first, second] = Array.from(row?.children ?? []);
    expect(first?.compareDocumentPosition(second!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(row && within(row).queryByRole("table")).toBeNull();
  });
});
