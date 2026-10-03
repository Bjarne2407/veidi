// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { eventSchema } from "@/contracts/events";
import { emptyState, replay } from "@/domain/reducer";

import { CONTENT } from "../../_learner/content";
import { LessonEntry } from "./lesson-entry";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push }),
  usePathname: () => "/lesson/u01-1",
}));
vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));
vi.mock("@/client/auth-client", () => ({ authClient: { useSession: vi.fn() } }));

const UNIT_2 = CONTENT.units[1];
const LESSON = UNIT_2?.lessons[0];
const NEXT = UNIT_2?.lessons[1];

function signedInWithLessonIntroduced() {
  const event = eventSchema.parse({
    kind: "lesson",
    ref: LESSON?.id,
    data: {},
    id: "019a0000-0000-7000-8000-000000000001",
    at: Date.now(),
    offsetMin: 0,
  });
  vi.mocked(useProgress).mockReturnValue({
    state: replay([event], CONTENT),
    isLoaded: true,
  } as ReturnType<typeof useProgress>);
  vi.mocked(authClient.useSession).mockReturnValue({
    data: { user: { id: "u1", isAnonymous: false } },
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const notFound = () => screen.queryByRole("heading", { name: "Seda lehte pole" });

const toLast = () => {
  for (let i = 0; i < 20; i += 1) {
    const next = screen.queryByRole("button", { name: "Continue" });
    if (!next) return;
    fireEvent.click(next);
  }
};

describe("lesson route", () => {
  it("shows an introduced lesson under a bar named for its unit, its arrow named Progress", () => {
    signedInWithLessonIntroduced();
    render(<LessonEntry id={LESSON?.id ?? ""} />);
    expect(screen.getByText(`Unit ${String(UNIT_2?.unit)}`)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Progress" }).getAttribute("href")).toBe("/progress");
    const region = screen.getByRole("region", { name: "Lesson" });
    expect(within(region).getByText("Lesson")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "New lesson" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(LESSON?.title);
    expect(notFound()).toBeNull();
  });

  it("lists all the lesson's live phrases in one list on its last screen", () => {
    signedInWithLessonIntroduced();
    render(<LessonEntry id={LESSON?.id ?? ""} />);
    toLast();
    const live = LESSON?.items.filter((item) => item.removed !== true) ?? [];
    expect(live.length).toBeGreaterThan(4);
    expect(screen.getAllByRole("list", { name: "Phrases" })).toHaveLength(1);
    const rows = within(screen.getByRole("list", { name: "Phrases" })).getAllByRole("listitem");
    expect(rows).toHaveLength(live.length);
    for (const item of live) expect(screen.getByText(item.et)).toBeTruthy();
  });

  it("opens a phrase to its report button, as in the session", () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    signedInWithLessonIntroduced();
    render(<LessonEntry id={LESSON?.id ?? ""} />);
    toLast();
    const phrases = screen.getByRole("list", { name: "Phrases" });
    expect(within(phrases).queryByRole("button", { name: "Report a mistake" })).toBeNull();
    fireEvent.click(within(phrases).getAllByRole("button", { expanded: false })[0]!);
    expect(within(phrases).getAllByRole("button", { name: "Report a mistake" })).toHaveLength(1);
  });

  it("starts a practice of the lesson on Practice these", () => {
    signedInWithLessonIntroduced();
    render(<LessonEntry id={LESSON?.id ?? ""} />);
    toLast();
    fireEvent.click(screen.getByRole("button", { name: "Practice these" }));
    expect(push).toHaveBeenCalledWith(`/session?kind=practice&lesson=${LESSON?.id ?? ""}`);
  });

  it("shows the not-found screen for a lesson not introduced", () => {
    signedInWithLessonIntroduced();
    render(<LessonEntry id={NEXT?.id ?? ""} />);
    expect(notFound()).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Lesson" })).toBeNull();
  });

  it("shows the not-found screen for an id content does not know", () => {
    signedInWithLessonIntroduced();
    render(<LessonEntry id="u99-9" />);
    expect(notFound()).toBeTruthy();
  });

  it("sends a signed-out visitor home", () => {
    vi.mocked(useProgress).mockReturnValue({
      state: emptyState(),
      isLoaded: true,
    } as ReturnType<typeof useProgress>);
    vi.mocked(authClient.useSession).mockReturnValue({
      data: null,
      isPending: false,
    } as unknown as ReturnType<typeof authClient.useSession>);
    render(<LessonEntry id={LESSON?.id ?? ""} />);
    expect(replace).toHaveBeenCalledWith("/");
  });
});
