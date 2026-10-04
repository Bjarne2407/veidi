// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReportBoard } from "./report-board";
import { groupsOf, NOW, report } from "./test-reports";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const TZ = "Europe/Tallinn";
const board = (groups = groupsOf(reports()), empty = "No open reports.") =>
  render(<ReportBoard groups={groups} empty={empty} now={NOW} timeZone={TZ} />);

function reports() {
  return [
    report({
      itemId: "u03-1-04",
      category: "audio",
      note: "It says räägib",
      createdAt: "2026-10-03T07:41:00.000Z",
      context: { mode: "dictate", answer: "Kas sa räägib", path: "/practice", appVersion: "0.9.2" },
    }),
    report({
      itemId: "u03-1-04",
      category: "estonian",
      createdAt: "2026-10-02T18:07:00.000Z",
      reporter: { email: null, inviteLabel: "Uni course" },
    }),
    report({
      itemId: "u06-3-02",
      category: "translation",
      note: "Marked wrong",
      createdAt: "2026-10-01T10:00:00.000Z",
    }),
  ];
}

const list = () => screen.getByTestId("group-list");
const picked = () => screen.getByTestId("picked-group");

describe("ReportBoard", () => {
  it("makes two open reports on one item one row with a 2 reports tag", () => {
    board();
    const rows = within(list()).getAllByRole("button");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText("2 reports")).toBeTruthy();
    expect(within(rows[1]!).queryByText(/reports/)).toBeNull();
  });

  it("shows in a row the title, the category of the newest report and how long ago", () => {
    board();
    const row = within(list()).getAllByRole("button")[0]!;
    expect(within(row).getByText("Kas sa räägid eesti keelt?").getAttribute("lang")).toBe("et");
    expect(within(row).getByText("Audio sounds wrong")).toBeTruthy();
    expect(within(row).getByText("1 hour ago")).toBeTruthy();
  });

  it("picks the first group on load and another when its row is clicked", () => {
    board();
    const rows = within(list()).getAllByRole("button");
    const first = rows[0]!;
    const second = rows[1]!;
    expect(first.getAttribute("aria-current")).toBe("true");
    expect(within(picked()).getByRole("heading", { level: 2 }).textContent).toBe(
      "Kas sa räägid eesti keelt?",
    );
    fireEvent.click(second);
    expect(second.getAttribute("aria-current")).toBe("true");
    expect(first.getAttribute("aria-current")).toBeNull();
    expect(within(picked()).getByRole("heading", { level: 2 }).textContent).toBe(
      "Palun üks kohv piimaga.",
    );
    expect(within(picked()).getByText("One coffee with milk, please.")).toBeTruthy();
  });

  it("picks the first group again when the picked one leaves the list", () => {
    const { rerender } = board();
    fireEvent.click(within(list()).getAllByRole("button")[1]!);
    rerender(
      <ReportBoard groups={groupsOf(reports()).slice(0, 1)} empty="x" now={NOW} timeZone={TZ} />,
    );
    expect(within(picked()).getByRole("heading", { level: 2 }).textContent).toBe(
      "Kas sa räägid eesti keelt?",
    );
  });

  it("shows the picked group's kinds, place, item and answers as facts, then a card per report", () => {
    const groups = groupsOf(reports());
    const first = groups[0];
    if (first) first.answers = { attempts: 48, wrong: 15 };
    board(groups);
    const view = within(picked());
    const text = picked().textContent;
    expect(text).toContain("KindAudio sounds wrong, Estonian is wrong");
    expect(text).toContain("WhereUnit 3 · Yes or no: kas");
    expect(text).toContain("Answers31% wrong in 48 attempts");
    expect(view.getByText("u03-1-04").tagName).toBe("CODE");
    expect(view.getByText("sofia@example.org")).toBeTruthy();
    expect(view.getByText("Guest · Uni course")).toBeTruthy();
    expect(view.getByText("Today, 10:41")).toBeTruthy();
    expect(view.getByText("Yesterday, 21:07")).toBeTruthy();
    expect(view.getByText("Dictation")).toBeTruthy();
    expect(view.getByText("Kas sa räägib")).toBeTruthy();
    expect(view.getAllByText("/practice")).toHaveLength(2);
  });

  it("leaves out a fact without a value and says No note. for an empty note", () => {
    board();
    const view = within(picked());
    // The second report has no exercise, typed answer or note; the first has all three.
    expect(view.getAllByText("Exercise")).toHaveLength(1);
    expect(view.getAllByText("Typed")).toHaveLength(1);
    expect(view.getAllByText("Version")).toHaveLength(2);
    expect(view.getAllByText("No note.")).toHaveLength(1);
    expect(view.queryByText("Answers")).toBeNull();
  });

  it("leaves out Where, Item and the English for a report without an item", () => {
    board(groupsOf([report({ itemId: null, category: "bug", note: "Button stays grey" })]));
    const view = within(picked());
    expect(view.queryByText("Where")).toBeNull();
    expect(view.queryByText("Item")).toBeNull();
    expect(view.queryByRole("button", { name: "Copy id" })).toBeNull();
    expect(view.getByRole("heading", { level: 2 }).textContent).toBe("Button stays grey");
    expect(view.getByText("Kind")).toBeTruthy();
  });

  it("leaves out Where and Answers for an item that left the content", () => {
    board(groupsOf([report({ itemId: "c99-9-99" })]));
    const view = within(picked());
    expect(view.getByRole("heading", { level: 2 }).textContent).toBe("c99-9-99");
    expect(view.getByText("Item")).toBeTruthy();
    expect(view.queryByText("Where")).toBeNull();
  });

  it("shows Resolved with the day for a resolved group", () => {
    board(groupsOf([report({ resolvedAt: "2026-10-02T22:30:00.000Z" })]));
    expect(within(picked()).getByText("Resolved 3 Oct")).toBeTruthy();
  });

  it("shows an HTML note and typed answer as text", () => {
    const note = '<img src=x onerror="alert(1)"><b>bold</b>';
    board(
      groupsOf([
        report({ note, context: { answer: "<i>typed</i>", path: "/p", appVersion: "1" } }),
      ]),
    );
    const view = within(picked());
    expect(view.getByText(note)).toBeTruthy();
    expect(view.getByText("<i>typed</i>")).toBeTruthy();
    expect(picked().querySelector("img, i, script")).toBeNull();
  });

  it("draws every group in full on the phone, before the list, in list order", () => {
    board();
    const phone = screen.getByTestId("phone-groups");
    const headings = within(phone).getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual([
      "Kas sa räägid eesti keelt?",
      "Palun üks kohv piimaga.",
    ]);
    expect(within(phone).getAllByText("No note.")).toHaveLength(1);
    expect(within(phone).getByText("Marked wrong")).toBeTruthy();
    expect(within(phone).queryByRole("button", { name: /reports/ })).toBeNull();
    expect(phone.compareDocumentPosition(list()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      list().compareDocumentPosition(picked()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each(["No open reports.", "No resolved reports.", "No reports yet."])(
    "says %s when the tab has no group",
    (empty) => {
      board([], empty);
      expect(screen.getByText(empty)).toBeTruthy();
      expect(screen.queryByTestId("group-list")).toBeNull();
    },
  );
});

describe("Copy id", () => {
  let writeText: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.useFakeTimers();
    writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
  });

  it("copies the item id, reads Copied for two seconds, then Copy id again", async () => {
    board();
    const button = within(picked()).getByRole("button", { name: "Copy id" });
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith("u03-1-04");
    expect(button.textContent).toBe("Copied");
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(button.textContent).toBe("Copied");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(button.textContent).toBe("Copy id");
  });

  it("keeps Copy id when the clipboard refuses", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    board();
    const button = within(picked()).getByRole("button", { name: "Copy id" });
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });
    expect(button.textContent).toBe("Copy id");
  });
});
