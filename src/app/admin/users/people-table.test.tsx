// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PeopleTable } from "./people-table";
import { ANNA, BO, GUEST, IDLE, NOW } from "./test-users";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const USERS = [IDLE, GUEST, BO, ANNA];

function renderTable(users = USERS) {
  render(<PeopleTable users={users} now={NOW} />);
}

function bodyRows() {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}
function order() {
  return bodyRows().map((r) => within(r).getAllByRole("cell")[0]?.textContent);
}
function header(name: string) {
  return screen.getByRole("columnheader", { name: new RegExp(`^${name}`) });
}

describe("PeopleTable", () => {
  it("starts on Last active, newest first, people without an event last", () => {
    renderTable();
    expect(order()).toEqual([
      "anna@example.com",
      "bo@example.comBanned",
      "Guest",
      "idle@example.com",
    ]);
    expect(screen.getByText("Click a column to sort. Sorted by last active.")).toBeTruthy();
    expect(header("Last active").textContent).toBe("Last active ↓");
  });

  it("sorts by Streak on a click and turns the order on a second click", () => {
    renderTable();
    fireEvent.click(within(header("Streak")).getByRole("button"));
    expect(order()).toEqual([
      "bo@example.comBanned",
      "anna@example.com",
      "Guest",
      "idle@example.com",
    ]);
    expect(header("Streak").textContent).toBe("Streak ↓");
    expect(screen.getByText("Click a column to sort. Sorted by streak.")).toBeTruthy();

    fireEvent.click(within(header("Streak")).getByRole("button"));
    expect(order()).toEqual([
      "Guest",
      "idle@example.com",
      "anna@example.com",
      "bo@example.comBanned",
    ]);
    expect(header("Streak").textContent).toBe("Streak ↑");
  });

  it("marks only the sorted header with aria-sort", () => {
    renderTable();
    expect(header("Last active").getAttribute("aria-sort")).toBe("descending");
    fireEvent.click(within(header("Answers")).getByRole("button"));
    fireEvent.click(within(header("Answers")).getByRole("button"));
    expect(header("Answers").getAttribute("aria-sort")).toBe("ascending");
    const marked = screen.getAllByRole("columnheader").filter((th) => th.hasAttribute("aria-sort"));
    expect(marked).toEqual([header("Answers")]);
  });

  it("keeps people without events last in both directions of Last active", () => {
    renderTable();
    expect(order().at(-1)).toBe("idle@example.com");
    fireEvent.click(within(header("Last active")).getByRole("button"));
    expect(order()).toEqual([
      "Guest",
      "bo@example.comBanned",
      "anna@example.com",
      "idle@example.com",
    ]);
  });

  it("has no sort button on Last 30 days or on the actions column", () => {
    renderTable();
    expect(within(header("Last 30 days")).queryByRole("button")).toBeNull();
    const last = screen.getAllByRole("columnheader").at(-1);
    expect(last && within(last).queryByRole("button")).toBeNull();
  });

  function cellTexts() {
    return bodyRows().map((r) =>
      within(r)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    );
  }

  it("shows a saved person's invite, joined date, numbers and last active", () => {
    renderTable();
    const [anna] = cellTexts();
    expect(anna?.[1]).toBe("Anna from work");
    expect(anna?.[2]).toBe("1 Aug");
    expect([anna?.[4], anna?.[5], anna?.[6], anna?.[7], anna?.[8]]).toEqual([
      "5",
      "12",
      "340",
      "3",
      "Today",
    ]);
  });

  it("shows dashes, the year, words and Never where there is no value", () => {
    renderTable();
    const [, bo, guest, idle] = cellTexts();
    expect(bo?.[1]).toBe("–");
    expect(bo?.[2]).toBe("24 Dec 2025");
    expect(bo?.[8]).toBe("Yesterday");
    expect([guest?.[1], guest?.[4], guest?.[7], guest?.[8]]).toEqual([
      "Library",
      "–",
      "–",
      "5 days ago",
    ]);
    expect(idle?.[8]).toBe("Never");
  });

  it("tags a banned person and nobody else", () => {
    renderTable();
    expect(screen.getAllByText("Banned")).toHaveLength(1);
    expect(within(bodyRows()[1]!).getByText("Banned")).toBeTruthy();
  });

  it("draws a person who has all 30 days as 30 cells and no blank space", () => {
    renderTable([BO]);
    const row = bodyRows()[0]!;
    expect(row.querySelectorAll("[data-level]")).toHaveLength(30);
    expect(row.querySelector("[data-level]")?.parentElement?.children).toHaveLength(30);
  });

  it("draws blank space before the first day and cells from it", () => {
    renderTable([GUEST]);
    const row = bodyRows()[0]!;
    const cells = row.querySelectorAll("[data-level]");
    expect(cells).toHaveLength(3);
    const strip = cells[0]?.parentElement;
    const [spacer, ...drawn] = [...(strip?.children ?? [])];
    expect(spacer?.hasAttribute("data-level")).toBe(false);
    expect((spacer as HTMLElement).style.width).toBe("268px");
    expect(drawn).toHaveLength(3);
  });

  it("shades a day by its minutes and gives hover and reader text with the date", () => {
    renderTable([GUEST]);
    const row = bodyRows()[0]!;
    const cells = [...row.querySelectorAll("[data-level]")];
    expect(cells.map((c) => c.getAttribute("data-level"))).toEqual(["1", "1", "0"]);
    expect(cells.map((c) => c.getAttribute("title"))).toEqual([
      "1 Oct: 2 min, 14 answers",
      "2 Oct: 2 min, 14 answers",
      "3 Oct: nothing",
    ]);
    const reader = row.querySelector(".sr-only");
    expect(reader?.textContent).toBe(
      "1 Oct: 2 min, 14 answers. 2 Oct: 2 min, 14 answers. 3 Oct: nothing",
    );
    expect(cells[0]?.closest("[aria-hidden='true']")).toBeTruthy();
  });

  it("says nothing only for a day with no minutes and no answers", () => {
    const person = {
      ...GUEST,
      days: GUEST.days.map((d) => (d ? { ...d, minutes: 0, answers: 3 } : d)),
    };
    renderTable([person]);
    expect(bodyRows()[0]!.querySelector("[data-level]")?.getAttribute("title")).toBe(
      "1 Oct: 0 min, 3 answers",
    );
  });

  it("names the actions button after the person", () => {
    renderTable();
    expect(screen.getByRole("button", { name: "Actions for anna@example.com" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Actions for Guest" })).toBeTruthy();
  });

  it("bans through the menu with a PATCH and refreshes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "Actions for anna@example.com" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ban" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u-anna", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBanned: true }),
    });
  });

  it("unbans a banned person through the menu", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "Actions for bo@example.com" }));
    expect(screen.queryByRole("menuitem", { name: "Ban" })).toBeNull();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Unban" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u-bo", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBanned: false }),
    });
  });

  it("asks before deleting, sends nothing on Cancel and a DELETE on Delete", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "Actions for Guest" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete…" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete Guest?")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Actions for Guest" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete…" }));
    dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u-guest", { method: "DELETE" });
  });
});
