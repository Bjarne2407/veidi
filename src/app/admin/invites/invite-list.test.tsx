// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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
  createdAt: "2026-05-01T10:00:00.000Z",
  members: [
    { id: "u-1", email: "anna@example.com", joinedAt: "2026-05-03T10:00:00.000Z" },
    { id: "u-2", email: null, joinedAt: "2026-05-04T10:00:00.000Z" },
  ],
};

describe("InviteList", () => {
  it("shows label, uses and who joined, a guest as guest", async () => {
    render(<InviteList invites={[erasmus]} />);
    expect(await screen.findByText("Erasmus group")).toBeTruthy();
    expect(screen.getByText("2 / 5")).toBeTruthy();
    expect(screen.getByText("anna@example.com · joined 3 May 2026")).toBeTruthy();
    expect(screen.getByText("Guest · joined 4 May 2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revoke" })).toBeTruthy();
  });

  it("marks a revoked invite and offers no second revoke", async () => {
    render(<InviteList invites={[{ ...erasmus, revokedAt: "2026-05-05T10:00:00.000Z" }]} />);
    expect(await screen.findByText("Revoked")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Revoke" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
  });
});
