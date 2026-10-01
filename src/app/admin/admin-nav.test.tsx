// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminNav } from "./admin-nav";

const nav = vi.hoisted(() => ({ pathname: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

afterEach(cleanup);

describe("AdminNav", () => {
  it("marks only the current section, and /admin only on an exact match", () => {
    nav.pathname = "/admin/reports";
    render(<AdminNav />);
    expect(screen.getByRole("navigation", { name: "Admin" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reports" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Access" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("link", { name: "Users" }).getAttribute("aria-current")).toBeNull();
  });

  it("marks Access on /admin", () => {
    nav.pathname = "/admin";
    render(<AdminNav />);
    expect(screen.getByRole("link", { name: "Access" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Access" }).className).toContain("bg-paper-2");
    expect(screen.getByRole("link", { name: "Users" }).className).not.toContain("bg-paper-2");
  });
});
