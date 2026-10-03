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

  it("gives the link a 44 px hit area through a before: pseudo element", () => {
    render(
      <AdminPanel title="Hours" link={{ href: "/admin/users", label: "People" }}>
        <p>x</p>
      </AdminPanel>,
    );
    const cls = screen.getByRole("link", { name: "People" }).className;
    expect(cls).toContain("before:absolute");
    expect(cls).toContain("before:-inset-y-3");
    expect(cls).toContain("before:-inset-x-2");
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

  it("shows an aside in the header, before the link", () => {
    const { container } = render(
      <AdminPanel
        title="Answers"
        aside={<span>legend</span>}
        link={{ href: "/admin/users", label: "People" }}
      >
        <p>x</p>
      </AdminPanel>,
    );
    const header = container.querySelector("header");
    expect(header?.contains(screen.getByText("legend"))).toBe(true);
    expect(header?.textContent).toBe("AnswerslegendPeople");
  });
});
