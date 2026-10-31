// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

import { Home, type HomeProps, testIntroHref } from "./home";
import { SyncStateContext } from "./sync-halted-line";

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
  lessonTitle: "Please, thank you, sorry",
  dueCount: 12,
  hasLeftovers: true,
  onStart: vi.fn(),
  wordOfTheDay: { et: "pood", en: "shop", unit: 4 },
  todayHref: "/",
  progressHref: "/progress",
  settingsHref: "/settings",
};

const LESSON = "New lesson: Please, thank you, sorry";

// The buttons in main outside the footer (the starts), in order, the accent one marked.
function starts(): string[] {
  return within(screen.getByRole("main"))
    .getAllByRole("button")
    .filter((b) => !b.closest("footer"))
    .map((b) => `${b.textContent}${b.className.includes("bg-brand") ? " (accent)" : ""}`);
}

describe("Home: the four states", () => {
  it.each<[string, Partial<HomeProps>, string[]]>([
    ["a lesson and reviews", {}, [`${LESSON} (accent)`, "Review 12 phrases"]],
    ["only reviews", { lessonTitle: null }, ["Review 12 phrases (accent)"]],
    ["only a lesson, leftovers or not", { dueCount: 0 }, [`${LESSON} (accent)`]],
    ["neither, with leftovers", { lessonTitle: null, dueCount: 0 }, ["Practice anyway"]],
    ["neither, without leftovers", { lessonTitle: null, dueCount: 0, hasLeftovers: false }, []],
  ])("with %s offers %j and no picker", (_, over, names) => {
    render(<Home {...props} {...over} />);
    expect(starts()).toEqual(names);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText("How long today?")).toBeNull();
  });

  it("puts the review in primary ink beside the lesson, with or between them", () => {
    render(<Home {...props} />);
    expect(screen.getByRole("button", { name: "Review 12 phrases" }).className).toContain("bg-ink");
    const or = screen.getByText("or");
    const lesson = screen.getByRole("button", { name: LESSON });
    const review = screen.getByRole("button", { name: "Review 12 phrases" });
    expect(lesson.compareDocumentPosition(or) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(or.compareDocumentPosition(review) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no or with one start", () => {
    render(<Home {...props} lessonTitle={null} />);
    expect(screen.queryByText("or")).toBeNull();
  });

  it("says Review 1 phrase for one", () => {
    render(<Home {...props} dueCount={1} />);
    expect(screen.getByRole("button", { name: "Review 1 phrase" })).toBeTruthy();
  });

  it("says all done for today with neither", () => {
    render(<Home {...props} lessonTitle={null} dueCount={0} />);
    expect(screen.getByText("All done for today.")).toBeTruthy();
  });

  it.each([
    [LESSON, {}, "/session?kind=lesson"],
    ["Review 12 phrases", {}, "/session?kind=review"],
    ["Practice anyway", { lessonTitle: null, dueCount: 0 }, "/session?kind=review"],
  ])("%s goes to %s", (name, over, href) => {
    const onStart = vi.fn();
    render(<Home {...props} {...over} onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name }));
    expect(onStart).toHaveBeenCalledExactlyOnceWith(href);
  });

  it("keeps the starts in the right panel from lg, centred below lg", () => {
    render(<Home {...props} />);
    const panel = screen.getByRole("button", { name: LESSON }).closest("section");
    expect(panel?.className).toContain("lg:bg-paper-2");
    expect(panel?.textContent).toContain("Word of the day");
    expect(screen.getByRole("button", { name: LESSON }).parentElement?.className).toContain(
      "text-center",
    );
  });
});

describe("Home: the unit test", () => {
  const offered = { ...props, test: { unit: 1, tried: false, hasNext: true } };

  it("offers the test as the accent where the new lesson was, review in primary ink", () => {
    render(<Home {...offered} />);
    expect(starts()).toEqual(["Unit 1 test20 phrases · 16 to pass (accent)", "Review 12 phrases"]);
    expect(screen.getByText("or")).toBeTruthy();
  });

  it("puts the pass line under the test title, not beside it", () => {
    render(<Home {...offered} />);
    const button = screen.getByText("20 phrases · 16 to pass").closest("button");
    expect(button?.className).toContain("flex-col");
  });

  it("says which unit the test opens in the sub line", () => {
    render(<Home {...offered} />);
    expect(
      screen.getByText("Welcome back. Unit 1 is learned: pass its test to open unit 2."),
    ).toBeTruthy();
  });

  it("goes to the gate intro", () => {
    const onStart = vi.fn();
    render(<Home {...offered} onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name: /^Unit 1 test/ }));
    expect(onStart).toHaveBeenCalledExactlyOnceWith(testIntroHref(1));
  });

  it("says Unit 1 test again tomorrow with only the review once tried today", () => {
    render(<Home {...props} test={{ unit: 1, tried: true, hasNext: true }} lessonTitle={null} />);
    expect(starts()).toEqual(["Review 12 phrases (accent)"]);
    expect(screen.getByText("Unit 1 test again tomorrow. 12 reviews are ready.")).toBeTruthy();
  });
});

describe("Home", () => {
  it("tucks the floe 4px up under the penguin feet", () => {
    const { container } = render(<Home {...props} />);
    expect(container.querySelector("div.rounded-\\[50\\%\\]")?.className).toContain("-mt-1 ");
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

describe("Home: the sync line", () => {
  it("shows the log-in line under the app bar when the sync is halted", () => {
    render(
      <SyncStateContext value="halted">
        <Home {...props} />
      </SyncStateContext>,
    );
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe(
      "/save?mode=login",
    );
  });

  it("shows no line otherwise", () => {
    render(<Home {...props} />);
    expect(screen.queryByText(/Not saved/)).toBeNull();
  });
});
