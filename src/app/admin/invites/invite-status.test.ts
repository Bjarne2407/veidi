import { describe, expect, it } from "vitest";

import { inviteStatus } from "./invite-status";

const live = { revokedAt: null };

describe("inviteStatus", () => {
  it("is Active below 90 percent", () => {
    expect(inviteStatus({ ...live, uses: 8, maxUses: 10 })).toEqual({
      label: "Active",
      tone: "on",
    });
    expect(inviteStatus({ ...live, uses: 0, maxUses: 1 }).label).toBe("Active");
  });

  it("is Almost full from 9 of 10", () => {
    expect(inviteStatus({ ...live, uses: 9, maxUses: 10 })).toEqual({
      label: "Almost full",
      tone: "warn",
    });
    expect(inviteStatus({ ...live, uses: 90, maxUses: 100 }).label).toBe("Almost full");
    expect(inviteStatus({ ...live, uses: 89, maxUses: 100 }).label).toBe("Active");
  });

  it("is Full at 10 of 10, also past it", () => {
    expect(inviteStatus({ ...live, uses: 10, maxUses: 10 })).toEqual({
      label: "Full",
      tone: "plain",
    });
    expect(inviteStatus({ ...live, uses: 11, maxUses: 10 }).label).toBe("Full");
  });

  it("is Revoked before anything else", () => {
    const revokedAt = "2026-05-05T10:00:00.000Z";
    expect(inviteStatus({ revokedAt, uses: 10, maxUses: 10 }).label).toBe("Revoked");
    expect(inviteStatus({ revokedAt, uses: 0, maxUses: 10 }).label).toBe("Revoked");
  });
});
