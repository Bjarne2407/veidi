// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

import { Home, type HomeProps } from "./home";
import { DEFAULT_MINUTES } from "./minutes-picker";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const props: HomeProps = {
  streakDays: 4,
  streakPetals: 4,
  dueCount: 12,
  hasNewLesson: true,
  minutes: 10,
  onMinutesChange: vi.fn(),
  onStart: vi.fn(),
  wordOfTheDay: { et: "pood", en: "shop", unit: 4 },
  todayHref: "/",
  progressHref: "/progress",
  settingsHref: "/settings",
};

describe("Home", () => {
  it("starts on the default 10 minutes", () => {
    render(<Home {...props} minutes={DEFAULT_MINUTES} />);
    const checked = screen.getAllByRole("radio").filter((r) => r.ariaChecked === "true");
    expect(checked.map((r) => r.getAttribute("aria-label"))).toEqual(["10 minutes"]);
    expect(screen.getByRole("button", { name: "Start 10 minutes" })).toBeTruthy();
  });

  it("tucks the floe 4px up under the penguin feet", () => {
    const { container } = render(<Home {...props} />);
    expect(container.querySelector("div.rounded-\\[50\\%\\]")?.className).toContain("-mt-1 ");
  });

  it("centres the minutes label below lg and keeps it left from lg", () => {
    render(<Home {...props} />);
    const section = screen.getByText("How long today?").closest("section");
    expect(section?.className).toContain("text-center");
    expect(section?.className).toContain("lg:text-left");
  });

  it("has the report sheet in the footer", () => {
    render(<Home {...props} />);
    const footer = screen.getByRole("navigation", { name: "Legal" });
    fireEvent.click(within(footer).getByRole("button", { name: "Report a mistake" }));
    expect(screen.getByRole("dialog", { name: "Report a mistake" })).toBeTruthy();
  });

  it("greets with the due count and lesson", () => {
    render(<Home {...props} />);
    expect(screen.getByRole("heading", { level: 1, name: "Tere tagasi!" })).toBeTruthy();
    expect(screen.getByText("Welcome back. 12 reviews and a new lesson are ready.")).toBeTruthy();
  });

  it("labels the start button with the minutes it was given", () => {
    const { rerender } = render(<Home {...props} minutes={5} />);
    expect(screen.getByRole("button", { name: "Start 5 minutes" })).toBeTruthy();
    rerender(<Home {...props} minutes={15} />);
    expect(screen.getByRole("button", { name: "Start 15 minutes" })).toBeTruthy();
    rerender(<Home {...props} minutes="open" />);
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });

  it("calls onStart and reports a minutes pick", () => {
    const onStart = vi.fn();
    const onMinutesChange = vi.fn();
    render(<Home {...props} onStart={onStart} onMinutesChange={onMinutesChange} />);
    fireEvent.click(screen.getByRole("radio", { name: /^15/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start 10 minutes" }));
    expect(onMinutesChange).toHaveBeenCalledExactlyOnceWith(15);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("renders the word of the day and the footer links", () => {
    render(<Home {...props} />);
    expect(screen.getByText("Word of the day, from unit 4")).toBeTruthy();
    expect(screen.getByText("pood")).toBeTruthy();
    expect(screen.getByText("shop")).toBeTruthy();
    for (const name of ["Privacy", "Impressum"]) {
      expect(screen.getByRole("link", { name })).toBeTruthy();
    }
  });

  it("shows the footer with the credit and the disclaimer", () => {
    render(<Home {...props} />);
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: CREDIT_TEXT }).getAttribute("href")).toBe(
      CREDIT_URL,
    );
    expect(footer.textContent).toContain(DISCLAIMER);
  });

  it("leaves out the word of the day when there is none", () => {
    const { wordOfTheDay: _word, ...rest } = props;
    render(<Home {...rest} />);
    expect(screen.queryByText(/Word of the day/)).toBeNull();
  });
});
