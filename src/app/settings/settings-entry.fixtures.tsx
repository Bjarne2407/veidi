import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, type Mock, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import { LOG_OUT_COPY } from "@/components/save-progress/copy";
import type { ProgressState } from "@/contracts/progress";

/** What Better Auth resolves when the sign-out went through. */
export const SIGN_OUT_OK = { data: { success: true }, error: null };
export const NO_SESSION = { data: null, error: null };
export const SAVED = { isAnonymous: false, email: "alex@example.com" };

export function sessionOf(id: string) {
  return { data: { user: { id } }, error: null };
}

/** The `useSession()` value for a signed-in user `u1`, or nobody. */
export function hookValue(user: object | null) {
  return { data: user && { user: { id: "u1", ...user } }, isPending: false };
}

export function progressOf(state: ProgressState): UseProgress {
  return {
    state,
    isLoaded: true,
    isServerLoaded: true,
    status: { state: "idle", pending: 0 },
    record: vi.fn(),
  };
}

export const never = () => new Promise<never>(() => undefined);

export function tapLogOut() {
  fireEvent.click(screen.getByRole("button", { name: /^Log out$/ }));
}

export function tapLogOutAnyway() {
  fireEvent.click(screen.getByRole("button", { name: LOG_OUT_COPY.confirm }));
}

export function tapStay() {
  fireEvent.click(screen.getByRole("button", { name: LOG_OUT_COPY.cancel }));
}

/** Fake timers (setTimeout only): let pending promises run, or move the clock. */
export function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

export const settle = () => advance(0);

export const offlineMessage = () => screen.queryByRole("alert");

export interface LogOutMocks {
  useSession: Mock;
  signOut: Mock;
  getSession: Mock;
  clearLocalData: Mock;
  prepareLogOut: Mock;
  locationReplace: Mock;
}

const CLEARED = {
  rowsCleared: true,
  settingsCleared: true,
  deleted: Promise.resolve("success"),
  deleteDone: Promise.resolve("success"),
};

/** The log out defaults: a signed-in user u1, a sign-out that works, nothing unsent, a live session. */
export function resetLogOutMocks(m: LogOutMocks) {
  localStorage.clear();
  m.useSession.mockReturnValue(hookValue(SAVED));
  m.signOut.mockReset().mockResolvedValue(SIGN_OUT_OK);
  m.getSession.mockReset().mockResolvedValue(sessionOf("u1"));
  m.clearLocalData.mockReset().mockResolvedValue(CLEARED);
  m.prepareLogOut.mockReset().mockResolvedValue({ unsent: { total: 0, answers: 0 } });
  m.locationReplace.mockReset();
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("location", { replace: m.locationReplace });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ minutes: 10, retention: 0.9 }))),
  );
}

export type Path = "nothing unsent" | "Log out anyway";
export const PATHS: Path[] = ["nothing unsent", "Log out anyway"];

/** Taps Log out, and on the dialog path confirms; the sign-out is under way after this. */
export async function startLogOut(
  m: LogOutMocks,
  Entry: () => React.JSX.Element | null,
  path: Path,
) {
  if (path === "Log out anyway") {
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 3, answers: 2 } });
  }
  render(<Entry />);
  tapLogOut();
  await settle();
  if (path === "Log out anyway") {
    tapLogOutAnyway();
    await settle();
  }
}

export function expectCleared(m: LogOutMocks) {
  expect(m.clearLocalData).toHaveBeenCalledTimes(1);
  expect(m.clearLocalData).toHaveBeenCalledWith("u1");
  expect(m.locationReplace).toHaveBeenCalledTimes(1);
  expect(m.locationReplace).toHaveBeenCalledWith("/");
}

export function expectNotCleared(m: LogOutMocks) {
  expect(m.clearLocalData).not.toHaveBeenCalled();
  expect(m.locationReplace).not.toHaveBeenCalled();
  expect(offlineMessage()?.textContent).toBe(LOG_OUT_COPY.offline);
  expect(screen.getByRole("button", { name: /^Log out$/ }).nextElementSibling).toBe(
    offlineMessage(),
  );
}

export const REJECTED = () => Promise.reject(new Error("offline"));
export const ERRORED = () => Promise.resolve({ data: null, error: { status: 500 } });
