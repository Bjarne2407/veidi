// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReportDetail } from "./report-detail";
import { groupsOf, NOW, report } from "./test-reports";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const played = vi.hoisted(() => ({ srcs: [] as string[] }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  class FakeAudio {
    constructor(src: string) {
      played.srcs.push(src);
    }
    addEventListener = vi.fn();
    pause = vi.fn();
    play() {
      return Promise.resolve();
    }
  }
  vi.stubGlobal("Audio", FakeAudio);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  played.srcs = [];
});

const show = (reports = [report(), report()]) => {
  const [group] = groupsOf(reports);
  render(<ReportDetail group={group!} now={NOW} timeZone="Europe/Tallinn" />);
  return reports;
};

describe("Mark resolved", () => {
  it("sends one PATCH per report of the group and refreshes once", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const reports = show();
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const r of reports) {
      expect(fetchMock).toHaveBeenCalledWith(`/api/admin/reports/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isResolved: true }),
      });
    }
  });

  it("still refreshes once when one request fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("is disabled while the requests are out", async () => {
    let answer: (res: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
      ),
    );
    show([report()]);
    const button = screen.getByRole("button", { name: "Mark resolved" });
    fireEvent.click(button);
    await waitFor(() => {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    });
    answer(new Response("{}", { status: 200 }));
    await waitFor(() => {
      expect((button as HTMLButtonElement).disabled).toBe(false);
    });
  });

  it("is not shown for a resolved group", () => {
    show([report({ resolvedAt: "2026-10-02T22:30:00.000Z" })]);
    expect(screen.queryByRole("button", { name: "Mark resolved" })).toBeNull();
    expect(screen.getByText("Resolved 3 Oct")).toBeTruthy();
  });
});

describe("Play audio", () => {
  it("is absent when the item has no clip", () => {
    show([report({ itemId: "u06-3-02" })]);
    expect(screen.queryByRole("button", { name: "Play audio" })).toBeNull();
    expect(screen.getByRole("button", { name: "Mark resolved" })).toBeTruthy();
  });

  it("is absent without a known item", () => {
    show([report({ itemId: null })]);
    expect(screen.queryByRole("button", { name: "Play audio" })).toBeNull();
  });

  it("plays the item's clip when clicked", () => {
    show([report()]);
    fireEvent.click(within(document.body).getByRole("button", { name: "Play audio" }));
    expect(played.srcs).toEqual(["/audio/kas.mp3"]);
  });
});
