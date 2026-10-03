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
});
