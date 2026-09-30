// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_REPORT_NOTE_LENGTH } from "@/contracts/api";

import { postReport } from "./post-report";
import { ReportSheet } from "./report-sheet";

vi.mock("next/navigation", () => ({ usePathname: () => "/learn" }));
// The build commit is set in CI (NEXT_PUBLIC_COMMIT), so pin it here.
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));
vi.mock("./post-report", () => ({ postReport: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(postReport)
    .mockReset()
    .mockResolvedValue({ id: "6f9619ff-8b86-4d11-b42d-00c04fc964ff" });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(props: Partial<React.ComponentProps<typeof ReportSheet>> = {}) {
  render(<ReportSheet trigger={<button type="button">Report</button>} {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Report" }));
}

const chip = (name: string) => screen.getByRole("button", { name });
const send = () => screen.getByRole("button", { name: "Send report" });

describe("report sheet", () => {
  it("opens from the trigger with the five categories", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Report a mistake" })).toBeTruthy();
    const group = screen.getByRole("group", { name: "What's wrong" });
    expect(group.querySelectorAll("button")).toHaveLength(5);
    for (const label of [
      "Estonian is wrong",
      "Translation is wrong",
      "Audio sounds wrong",
      "App bug",
      "Other",
    ]) {
      expect(chip(label).getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("selects one category at a time", () => {
    open();
    fireEvent.click(chip("App bug"));
    fireEvent.click(chip("Other"));
    expect(chip("App bug").getAttribute("aria-pressed")).toBe("false");
    expect(chip("Other").getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps Send disabled until a category is picked", () => {
    open();
    expect((send() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(chip("Audio sounds wrong"));
    expect((send() as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows the phrase as a quote", () => {
    open({ phrase: { et: "Kas sa räägid inglise keelt?", en: "Do you speak English?" } });
    expect(screen.getByText("Kas sa räägid inglise keelt?").tagName).toBe("B");
    expect(screen.getByText("Do you speak English?")).toBeTruthy();
  });

  it("caps the note at the contract length", () => {
    open();
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Details" });
    expect(field.maxLength).toBe(MAX_REPORT_NOTE_LENGTH);
    expect(field.placeholder).toBe("What should it say? (optional)");
  });

  it("posts the category, note and a context with the pathname only", async () => {
    open({ itemId: "w-tere", mode: "produce", answer: "tere" });
    fireEvent.click(chip("Estonian is wrong"));
    fireEvent.change(screen.getByRole("textbox", { name: "Details" }), {
      target: { value: "should be Tere" },
    });
    fireEvent.click(send());
    await screen.findByText("Report sent");
    expect(postReport).toHaveBeenCalledWith({
      itemId: "w-tere",
      category: "estonian",
      note: "should be Tere",
      context: {
        itemId: "w-tere",
        mode: "produce",
        answer: "tere",
        path: "/learn",
        appVersion: "test-commit",
      },
    });
  });

  it("sends a null item id when none is given", async () => {
    open();
    fireEvent.click(chip("App bug"));
    fireEvent.click(send());
    await screen.findByText("Report sent");
    expect(vi.mocked(postReport).mock.calls[0]?.[0].itemId).toBeNull();
  });

  it("shows the success state, closes from its button and reopens fresh", async () => {
    open({ closeLabel: "Back to the card" });
    fireEvent.click(chip("Other"));
    fireEvent.click(send());
    await screen.findByText("Report sent");
    expect(screen.getByText("Thank you. Fixes go out with the next update.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to the card" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    fireEvent.click(screen.getByRole("button", { name: "Report" }));
    expect(chip("Other").getAttribute("aria-pressed")).toBe("false");
    expect((send() as HTMLButtonElement).disabled).toBe(true);
  });

  it("defaults the success button to Close", async () => {
    open();
    fireEvent.click(chip("Other"));
    fireEvent.click(send());
    await screen.findByText("Report sent");
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });

  it("shows an alert and keeps the note when sending fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(postReport).mockRejectedValue(new Error("HTTP 500"));
    open();
    fireEvent.click(chip("Other"));
    fireEvent.change(screen.getByRole("textbox", { name: "Details" }), {
      target: { value: "keep me" },
    });
    fireEvent.click(send());
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't send the report. Please try again.",
    );
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Details" }).value).toBe(
      "keep me",
    );
    expect(chip("Other").getAttribute("aria-pressed")).toBe("true");
    expect((send() as HTMLButtonElement).disabled).toBe(false);
  });

  it("disables Send and marks it busy while sending", async () => {
    vi.mocked(postReport).mockReturnValue(new Promise(() => undefined));
    open();
    fireEvent.click(chip("Other"));
    fireEvent.click(send());
    await waitFor(() => {
      expect(send().getAttribute("aria-busy")).toBe("true");
    });
    expect((send() as HTMLButtonElement).disabled).toBe(true);
  });

  it("closes on Escape", async () => {
    open();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("can be driven controlled, with a fresh form on each open", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
            }}
          >
            Flag
          </button>
          <ReportSheet open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Flag" }));
    fireEvent.click(chip("Other"));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    fireEvent.click(screen.getByRole("button", { name: "Flag" }));
    expect(chip("Other").getAttribute("aria-pressed")).toBe("false");
  });
});
