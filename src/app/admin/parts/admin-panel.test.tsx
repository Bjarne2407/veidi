// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AdminPanel } from "./admin-panel";

afterEach(cleanup);

describe("AdminPanel", () => {
  it("shows the title as a heading, the children and the link", () => {
    render(
      <AdminPanel title="Last 14 days" link={{ href: "/admin/users", label: "People" }}>
        <p>inside</p>
      </AdminPanel>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Last 14 days" })).toBeTruthy();
    expect(screen.getByText("inside")).toBeTruthy();
    expect(screen.getByRole("link", { name: "People" }).getAttribute("href")).toBe("/admin/users");
  });

  it("has no link without one and takes a class for the grid span", () => {
    const { container } = render(
      <AdminPanel title="Hours" className="col-span-4">
        <p>x</p>
      </AdminPanel>,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector("section")?.className).toContain("col-span-4");
  });
});
