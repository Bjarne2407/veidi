import { describe, expect, it } from "vitest";

import type { AdminReport } from "@/server/admin/reports";

import { groupReports } from "./group-reports";

let n = 0;
function report(over: Partial<AdminReport> & { createdAt: string }): AdminReport {
  n += 1;
  return {
    id: `r${n}`,
    itemId: "tere",
    category: "estonian",
    note: "",
    context: { path: "/", appVersion: "1" },
    resolvedAt: null,
    reporter: { email: null, inviteLabel: null },
    ...over,
  };
}

describe("groupReports", () => {
  it("puts two reports on one item into one group, newest first", () => {
    const groups = groupReports([
      report({ id: "old", createdAt: "2026-10-01T10:00:00Z", category: "audio" }),
      report({ id: "new", createdAt: "2026-10-02T10:00:00Z", category: "bug" }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      itemId: "tere",
      count: 2,
      createdAt: "2026-10-02T10:00:00Z",
      category: "bug",
      resolved: false,
      note: null,
    });
    expect(groups[0]!.reports.map((r) => r.id)).toEqual(["new", "old"]);
  });

  it("keeps a report without an item as its own group with its first note line", () => {
    const groups = groupReports([
      report({ itemId: null, note: "Broken\nmore", createdAt: "2026-10-01T10:00:00Z" }),
      report({ itemId: null, note: "Other", createdAt: "2026-10-01T09:00:00Z" }),
      report({ createdAt: "2026-10-01T08:00:00Z" }),
    ]);
    expect(groups.map((g) => [g.itemId, g.count, g.note])).toEqual([
      [null, 1, "Broken"],
      [null, 1, "Other"],
      ["tere", 1, null],
    ]);
  });

  it("keeps a resolved and an open report on the same item apart", () => {
    const groups = groupReports([
      report({ createdAt: "2026-10-01T10:00:00Z", resolvedAt: "2026-10-02T10:00:00Z" }),
      report({ createdAt: "2026-10-03T10:00:00Z" }),
    ]);
    expect(groups.map((g) => [g.resolved, g.count])).toEqual([
      [false, 1],
      [true, 1],
    ]);
  });
});
