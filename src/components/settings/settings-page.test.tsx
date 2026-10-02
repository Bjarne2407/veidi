// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

import { SettingsPage, type SettingsPageProps } from "./settings-page";

afterEach(cleanup);

function setup(over: Partial<SettingsPageProps> = {}) {
  const props: SettingsPageProps = {
    minutes: 10,
    onMinutesChange: vi.fn(),
    sounds: true,
    onSoundsChange: vi.fn(),
    autoPlay: true,
    onAutoPlayChange: vi.fn(),
    vibration: true,
    onVibrationChange: vi.fn(),
    theme: "system",
    onThemeChange: vi.fn(),
    account: { kind: "saved", email: "alex@example.com" },
    onLogOut: vi.fn(),
    saveHref: "/save",
    onDownloadData: vi.fn(),
    onDeleteAccount: vi.fn(),
    backHref: "/",
    privacyHref: "/privacy",
    impressumHref: "/impressum",
    version: "0.1 (a1b2c3d)",
    ...over,
  };
  const { rerender } = render(<SettingsPage {...props} />);
  return { ...props, props, rerender };
}

let scrollIntoView: Mock<Element["scrollIntoView"]>;
beforeEach(() => {
  scrollIntoView = vi.fn<Element["scrollIntoView"]>();
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe("SettingsPage", () => {
  it("renders every section and row", () => {
    setup();
    for (const t of ["Sessions", "Look", "Account", "Your data", "About"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByRole("radiogroup", { name: "Usual length" })).toBeTruthy();
    for (const n of ["Sounds", "Play phrases automatically", "Vibration"]) {
      expect(screen.getByRole("switch", { name: new RegExp(`^${n}`) })).toBeTruthy();
    }
    expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
    expect(screen.getByText("A soft chime for right answers")).toBeTruthy();
    expect(screen.getByText("When a new phrase appears")).toBeTruthy();
    expect(screen.getByText("On Android phones")).toBeTruthy();
    expect(screen.getByText("Everything you answered, as a file")).toBeTruthy();
    expect(screen.getByText("Removes all progress right away")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report a mistake" })).toBeTruthy();
    for (const n of ["Privacy", "Impressum"]) {
      expect(screen.getByRole("link", { name: n })).toBeTruthy();
    }
    expect(screen.getByRole("link", { name: "Back" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
  });

  it("shows Report a mistake as a tap row that opens the report sheet", () => {
    setup();
    const row = screen.getByRole("button", { name: "Report a mistake" });
    expect(row.className).toContain("min-h-14");
    expect(row.querySelector("svg")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(row);
    expect(screen.getByRole("dialog", { name: "Report a mistake" })).toBeTruthy();
  });

  it.each([
    ["Sounds", "onSoundsChange"],
    ["Play phrases automatically", "onAutoPlayChange"],
    ["Vibration", "onVibrationChange"],
  ] as const)("switching %s off calls only %s, with false", (label, handler) => {
    const p = setup();
    fireEvent.click(screen.getByRole("switch", { name: new RegExp(`^${label}`) }));
    expect(p[handler]).toHaveBeenCalledExactlyOnceWith(false);
    for (const other of ["onSoundsChange", "onAutoPlayChange", "onVibrationChange"] as const) {
      if (other !== handler) expect(p[other]).not.toHaveBeenCalled();
    }
  });

  it("calls onThemeChange with dark when Dark is picked", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(p.onThemeChange).toHaveBeenCalledExactlyOnceWith("dark");
  });

  it("moves the theme with arrow keys", () => {
    const p = setup();
    fireEvent.keyDown(screen.getByRole("radio", { name: "Auto" }), { key: "ArrowRight" });
    expect(p.onThemeChange).toHaveBeenCalledExactlyOnceWith("light");
  });

  it("calls onMinutesChange from the Usual length picker", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("radio", { name: "15 minutes" }));
    expect(p.onMinutesChange).toHaveBeenCalledExactlyOnceWith(15);
  });

  it("shows the email and Log out for a saved account", () => {
    const p = setup();
    expect(screen.getByText("alex@example.com")).toBeTruthy();
    expect(screen.queryByText("Save your progress")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(p.onLogOut).toHaveBeenCalledTimes(1);
  });

  it("offers Save your progress and no Log out for a guest", () => {
    setup({ account: { kind: "guest" } });
    expect(screen.getByRole("link", { name: "Save your progress" }).getAttribute("href")).toBe(
      "/save",
    );
    expect(screen.queryByText("Log out")).toBeNull();
    expect(screen.queryByText("Email")).toBeNull();
  });

  it("shows the log out error as an alert right under the Log out row", () => {
    setup({ logOutError: "No connection." });
    const alert = screen.getByRole("alert");
    const button = screen.getByRole("button", { name: "Log out" });
    expect(alert.tagName).toBe("P");
    expect(alert.textContent).toBe("No connection.");
    for (const c of ["text-wrong", "m-0", "text-sm", "scroll-mb-4"])
      expect(alert.classList).toContain(c);
    expect(button.nextElementSibling).toBe(alert);
    const wrapper = button.parentElement;
    expect(wrapper?.children).toHaveLength(2);
    expect(wrapper?.parentElement).toBe(screen.getByText("Account").nextElementSibling);
  });

  it.each([[undefined], [""]])("shows no alert without a log out error (%j)", (logOutError) => {
    setup({ logOutError });
    const button = screen.getByRole("button", { name: "Log out" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(button.parentElement?.children).toHaveLength(1);
    expect(button.className).toContain("min-h-14");
  });

  it("shows no log out error to a guest", () => {
    setup({ account: { kind: "guest" }, logOutError: "No connection." });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("scrolls the error into view once when it appears", () => {
    const p = setup({ logOutError: "No connection." });
    const rerender = (over: Partial<SettingsPageProps>) => {
      p.rerender(<SettingsPage {...p.props} {...over} />);
    };
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("alert"));
    rerender({ sounds: false });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    rerender({ logOutError: undefined });
    expect(screen.queryByRole("alert")).toBeNull();
    rerender({ logOutError: "No connection." });
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("calls the download and delete handlers", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("button", { name: /Download my data/ }));
    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    expect(p.onDownloadData).toHaveBeenCalledTimes(1);
    expect(p.onDeleteAccount).toHaveBeenCalledTimes(1);
  });

  it("shows the version in the credit", () => {
    setup();
    const link = screen.getByRole("link", { name: CREDIT_TEXT });
    expect(link.getAttribute("href")).toBe(CREDIT_URL);
    expect(link.parentElement?.textContent).toBe(
      `Veidi 0.1 (a1b2c3d). ${CREDIT_TEXT}. ${DISCLAIMER}`,
    );
  });
});
