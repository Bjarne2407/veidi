// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SegmentedControl } from "./segmented-control";

afterEach(cleanup);

const options = [
  { value: "answers", label: "Answers" },
  { value: "people", label: "People" },
] as const;

describe("SegmentedControl", () => {
  it("marks only the chosen option as pressed", () => {
    render(<SegmentedControl options={options} value="people" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "People" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Answers" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("calls onChange with the value of the clicked option", () => {
    const onChange = vi.fn();
    render(<SegmentedControl options={options} value="people" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Answers" }));
    expect(onChange).toHaveBeenCalledWith("answers");
  });

  it("renders links with aria-current when given hrefs", () => {
    render(
      <SegmentedControl
        options={options}
        value="people"
        hrefs={{ answers: "/x", people: "/x?range=all" }}
      />,
    );
    const people = screen.getByRole("link", { name: "People" });
    expect(people.getAttribute("href")).toBe("/x?range=all");
    expect(people.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("link", { name: "Answers" }).getAttribute("aria-current")).toBeNull();
    expect(people.className).toContain("before:-inset-y-1.5");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
