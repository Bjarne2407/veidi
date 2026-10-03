import { describe, expect, it } from "vitest";

import { countUsers, filterUsers, matchesSearch } from "./people-filter";
import { ANNA, BO, GUEST, IDLE } from "./test-users";

const ALL = [ANNA, BO, GUEST, IDLE];
const ids = (users: { id: string }[]) => users.map((u) => u.id);

describe("matchesSearch", () => {
  it("finds the text in the middle of an email, ignoring case", () => {
    expect(matchesSearch(ANNA, "NA@EXAM")).toBe(true);
    expect(matchesSearch(ANNA, "bo@")).toBe(false);
  });

  it("finds the text in the invite label, and a person without a label or email only by the other", () => {
    expect(matchesSearch(ANNA, "from WORK")).toBe(true);
    expect(matchesSearch(GUEST, "brar")).toBe(true);
    expect(matchesSearch(GUEST, "example")).toBe(false);
    expect(matchesSearch(BO, "work")).toBe(false);
  });

  it("matches everyone on blank text", () => {
    expect(matchesSearch(GUEST, "")).toBe(true);
    expect(matchesSearch(GUEST, "   ")).toBe(true);
  });
});

describe("filterUsers", () => {
  it("keeps the order and everyone for All with no search", () => {
    expect(ids(filterUsers(ALL, "", "all"))).toEqual(ids(ALL));
  });

  it("Saved is everyone who is not a guest, Guests the rest", () => {
    expect(ids(filterUsers(ALL, "", "saved"))).toEqual(["u-anna", "u-bo", "u-idle"]);
    expect(ids(filterUsers(ALL, "", "guests"))).toEqual(["u-guest"]);
  });

  it("Banned lists a banned saved person too", () => {
    expect(ids(filterUsers(ALL, "", "banned"))).toEqual(["u-bo"]);
  });

  it("applies the search and the filter together", () => {
    expect(ids(filterUsers(ALL, "i", "guests"))).toEqual(["u-guest"]);
    expect(ids(filterUsers(ALL, "library", "saved"))).toEqual([]);
  });
});

describe("countUsers", () => {
  it("counts the whole list per filter, a banned saved person in Saved and Banned", () => {
    expect(countUsers(ALL)).toEqual({ all: 4, saved: 3, guests: 1, banned: 1 });
    expect(countUsers([])).toEqual({ all: 0, saved: 0, guests: 0, banned: 0 });
  });
});
