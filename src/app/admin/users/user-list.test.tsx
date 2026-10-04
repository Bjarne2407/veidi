// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UserList } from "./user-list";
import type { UserRowProps } from "./user-row-props";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const anna: UserRowProps = {
  id: "u-1",
  label: null,
  email: "anna@example.com",
  isGuest: false,
  joinedAt: "2026-01-04T10:00:00.000Z",
  streak: 0,
  daysActive: 0,
  answers: 0,
  currentUnit: null,
  isBanned: false,
  days: Array.from({ length: 30 }, () => null),
  daysSinceActive: null,
};

describe("UserList", () => {
  it("renders the rows in the browser", async () => {
    render(
      <UserList
        users={[anna, { ...anna, id: "u-2", email: "bo@example.com" }]}
        now="2026-10-03T09:00:00.000Z"
      />,
    );
    expect(
      (await screen.findAllByText("anna@example.com", {}, { timeout: 10_000 })).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("bo@example.com").length).toBeGreaterThan(0);
  }, 15_000);
});
