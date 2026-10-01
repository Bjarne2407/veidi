// The iPhone "add to home screen" sheet is offered once, in Safari, after a session.
// The flag lives in localStorage: it belongs to this phone, and blocked storage never throws.
const INSTALL_SHOWN_KEY = "veidi.installShown";

export interface InstallContext {
  userAgent: string;
  /** Already running from the home screen (`navigator.standalone` or display-mode: standalone). */
  standalone: boolean;
  /** The sheet was closed before. */
  shown: boolean;
}

/** iPhone Safari only: other iOS browsers (Chrome, Firefox, Edge, Opera) cannot add to the home screen. */
export function isIphoneSafari(userAgent: string): boolean {
  const otherBrowser = ["CriOS", "FxiOS", "EdgiOS", "OPiOS"].some((name) =>
    userAgent.includes(name),
  );
  return userAgent.includes("iPhone") && userAgent.includes("Safari") && !otherBrowser;
}

export function shouldOfferInstall({ userAgent, standalone, shown }: InstallContext): boolean {
  return !shown && !standalone && isIphoneSafari(userAgent);
}

function readShown(): boolean {
  try {
    return localStorage.getItem(INSTALL_SHOWN_KEY) !== null;
  } catch (error) {
    console.warn("Could not read the install flag", error);
    return false;
  }
}

/** Remembers that the sheet was closed. Blocked storage is fine: it then shows again next time. */
export function markInstallShown(): void {
  try {
    localStorage.setItem(INSTALL_SHOWN_KEY, "1");
  } catch (error) {
    console.warn("Could not save the install flag", error);
  }
}

/** Reads the browser once: is the install sheet due now? */
export function installDue(): boolean {
  // Safari's own flag, absent from the DOM types.
  const standalone =
    ("standalone" in navigator && navigator.standalone === true) ||
    window.matchMedia("(display-mode: standalone)").matches;
  return shouldOfferInstall({ userAgent: navigator.userAgent, standalone, shown: readShown() });
}
