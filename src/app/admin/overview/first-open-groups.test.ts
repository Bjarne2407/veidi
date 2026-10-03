import { describe, expect, it } from "vitest";

import type { ReportGroup } from "../parts/group-reports";
import { firstOpenGroups } from "./first-open-groups";

const group = (key: string, resolved = false): ReportGroup => ({
  key,
  itemId: key,
  reports: [],
  count: 2,
  createdAt: "2026-10-03T11:00:00Z",
  category: "estonian",
  resolved,
  note: null,
});

describe("firstOpenGroups", () => {
  it("drops a resolved group", () => {
    expect(firstOpenGroups([group("a", true)])).toEqual([]);
  });

  it("keeps an open group", () => {
    expect(firstOpenGroups([group("a")]).map((g) => g.key)).toEqual(["a"]);
  });

  it("keeps the newest three of four open groups", () => {
    const keys = firstOpenGroups(["a", "b", "c", "d"].map((k) => group(k))).map((g) => g.key);
    expect(keys).toEqual(["a", "b", "c"]);
  });

  it("keeps only the fields the panel draws", () => {
    expect(Object.keys(firstOpenGroups([group("a")])[0]!).sort()).toEqual([
      "category",
      "count",
      "createdAt",
      "itemId",
      "key",
      "note",
    ]);
  });
});
