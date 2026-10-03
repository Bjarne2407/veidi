// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminNav } from "./admin-nav";

const nav = vi.hoisted(() => ({ pathname: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

afterEach(cleanup);

function current(): string[] {
  return screen
    .getAllByRole("link")
    .filter((l) => l.getAttribute("aria-current") === "page")
    .map((l) => l.getAttribute("href") ?? "");
}

describe("AdminNav", () => {
  it("lists the five links in order with their hrefs", () => {
    nav.pathname = "/admin";
    render(<AdminNav openReports={0} />);
    expect(screen.getByRole("navigation", { name: "Admin" })).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Overview",
      "Reports",
      "People",
      "Content",
      "Invites",
    ]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/admin",
      "/admin/reports",
      "/admin/users",
      "/admin/content",
      "/admin/invites",
    ]);
  });

  it.each([
    ["/admin", "/admin"],
    ["/admin/reports", "/admin/reports"],
    ["/admin/users", "/admin/users"],
    ["/admin/users/abc", "/admin/users"],
    ["/admin/content", "/admin/content"],
    ["/admin/invites", "/admin/invites"],
  ])("marks only the matching link as current on %s", (pathname, href) => {
    nav.pathname = pathname;
    render(<AdminNav openReports={0} />);
    expect(current()).toEqual([href]);
  });

  it("puts the current link on the paper surface", () => {
    nav.pathname = "/admin/content";
    render(<AdminNav openReports={0} />);
    expect(screen.getByRole("link", { name: "Content" }).className).toContain("bg-paper");
    expect(screen.getByRole("link", { name: "People" }).className).not.toContain("bg-paper");
  });

  it("shows no badge on Reports when nothing is open", () => {
    nav.pathname = "/admin";
    render(<AdminNav openReports={0} />);
    expect(screen.getByRole("link", { name: "Reports" }).textContent).toBe("Reports");
  });

  it("shows the open count on Reports and keeps its name starting with Reports", () => {
    nav.pathname = "/admin";
    render(<AdminNav openReports={3} />);
    const link = screen.getByRole("link", { name: "Reports 3" });
    expect(link.textContent).toBe("Reports 3");
    expect(screen.queryByRole("link", { name: "Reports" })).toBeNull();
  });

  it("scrolls the current link into view on load", () => {
    nav.pathname = "/admin/content";
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<AdminNav openReports={0} />);
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ inline: "nearest", block: "nearest" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("link", { name: "Content" }));
  });
});
