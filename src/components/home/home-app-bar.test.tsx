// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HomeAppBar } from "./home-app-bar";

afterEach(cleanup);

describe("HomeAppBar", () => {
  it("has Progress and Settings controls, the streak and the desktop nav", () => {
    render(
      <HomeAppBar
        streakDays={4}
        streakPetals={4}
        todayHref="/"
        progressHref="/progress"
        settingsHref="/settings"
      />,
    );
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings");
    const progress = screen.getAllByRole("link", { name: "Progress" });
    expect(progress.length).toBeGreaterThan(0);
    expect(progress.every((a) => a.getAttribute("href") === "/progress")).toBe(true);
    expect(screen.getByRole("img", { name: "4-day streak" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Today" }).getAttribute("aria-current")).toBe("page");
  });
});
