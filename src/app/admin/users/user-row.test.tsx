// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UserRow, type UserRowProps } from "./user-row";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const saved: UserRowProps = {
  id: "u-1",
  label: "Anna from work",
  email: "anna@example.com",
  isGuest: false,
  joinedAt: "2026-01-04T10:00:00.000Z",
  lastActiveAt: "2026-02-10T09:00:00.000Z",
  streak: 5,
  daysActive: 12,
  answers: 340,
  currentUnit: 3,
  isBanned: false,
  days: Array.from({ length: 30 }, (_, i) => ({
    day: `2026-02-${String(i - 19).padStart(2, "0")}`,
    minutes: 0,
    answers: 0,
  })).map((d, i) => (i < 20 ? null : d)),
  lastActiveDay: "2026-02-10",
  daysSinceActive: 0,
};

function renderRow(props: UserRowProps) {
  render(
    <ul>
      <UserRow {...props} />
    </ul>,
  );
}

function stat(term: string) {
  const dt = screen.getByText(term);
  return dt.parentElement ? within(dt.parentElement).getByRole("definition").textContent : null;
}

describe("UserRow", () => {
  it("shows the email, label, saved, every number and the actions", () => {
    renderRow(saved);
    expect(screen.getByText("anna@example.com")).toBeTruthy();
    expect(screen.getByText("Anna from work")).toBeTruthy();
    expect(screen.getByText("Saved")).toBeTruthy();
    expect(stat("Joined")).toBe("4 Jan 2026");
    expect(stat("Last active")).toBe("10 Feb 2026");
    expect(stat("Streak")).toBe("5");
    expect(stat("Days active")).toBe("12");
    expect(stat("Answers")).toBe("340");
    expect(stat("Current unit")).toBe("3");
    expect(screen.getByRole("button", { name: "Ban" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    expect(screen.queryByText(/banned/)).toBeNull();
  });

  it("shows a guest with the invite label and no email, with dashes for no activity", () => {
    renderRow({
      ...saved,
      email: null,
      isGuest: true,
      lastActiveAt: null,
      currentUnit: null,
      streak: 0,
      daysActive: 0,
      answers: 0,
    });
    expect(screen.getByText("Anna from work")).toBeTruthy();
    expect(screen.getByText("Guest")).toBeTruthy();
    expect(stat("Last active")).toBe("–");
    expect(stat("Current unit")).toBe("–");
  });

  it("calls a guest without a label guest", () => {
    renderRow({ ...saved, email: null, label: null, isGuest: true });
    expect(screen.getByText("Guest")).toBeTruthy();
    expect(screen.getByText("guest")).toBeTruthy();
  });

  it("marks a banned user and offers Unban", () => {
    renderRow({ ...saved, isBanned: true });
    expect(screen.getByText(/banned/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unban" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ban" })).toBeNull();
  });
});
