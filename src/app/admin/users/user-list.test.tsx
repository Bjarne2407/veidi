// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UserList } from "./user-list";
import type { UserRowProps } from "./user-row";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

const anna: UserRowProps = {
  id: "u-1",
  label: null,
  email: "anna@example.com",
  isGuest: false,
  joinedAt: "2026-01-04T10:00:00.000Z",
  lastActiveAt: null,
  streak: 0,
  daysActive: 0,
  answers: 0,
  currentUnit: null,
  isBanned: false,
};

describe("UserList", () => {
  it("leaves the rows out of the server HTML", () => {
    expect(renderToString(<UserList users={[anna]} />)).not.toContain("anna@example.com");
  });

  it("renders the rows in the browser", async () => {
    render(<UserList users={[anna, { ...anna, id: "u-2", email: "bo@example.com" }]} />);
    expect(await screen.findByText("anna@example.com")).toBeTruthy();
    expect(screen.getByText("bo@example.com")).toBeTruthy();
  });
});
