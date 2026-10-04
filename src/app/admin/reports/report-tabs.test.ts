import { describe, expect, it } from "vitest";

import { groupsOfTab, tabOptions } from "./report-tabs";
import { groupsOf, report } from "./test-reports";

const groups = groupsOf([
  report({
    itemId: "u06-3-02",
    createdAt: "2026-10-03T08:00:00.000Z",
    resolvedAt: "2026-10-03T08:30:00.000Z",
  }),
  report({ itemId: "u03-1-04", createdAt: "2026-10-03T07:00:00.000Z" }),
  report({ itemId: "u03-1-04", createdAt: "2026-10-03T06:00:00.000Z" }),
  report({ itemId: null, note: "Bug", createdAt: "2026-10-02T07:00:00.000Z" }),
]);

describe("tabOptions", () => {
  it("counts groups, not reports, and gives All no count", () => {
    expect(tabOptions(groups).map((o) => o.label)).toEqual(["Open 2", "Resolved 1", "All"]);
  });
});

describe("groupsOfTab", () => {
  it("lists the open groups on Open and the resolved ones on Resolved", () => {
    expect(groupsOfTab(groups, "open").map((g) => g.title)).toEqual([
      "Kas sa räägid eesti keelt?",
      "Bug",
    ]);
    expect(groupsOfTab(groups, "resolved").map((g) => g.title)).toEqual([
      "Palun üks kohv piimaga.",
    ]);
  });

  it("lists open groups first on All although a resolved group has the newest report", () => {
    expect(groupsOfTab(groups, "all").map((g) => g.resolved)).toEqual([false, false, true]);
  });
});
