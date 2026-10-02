// Words for the save-progress flow and the delete-account dialog. Mockup strings
// (round 5, screen 9) where they exist; the rest were set by the plan lead.

export type SaveErrorKind =
  "wrong" | "expired" | "too-many-tries" | "rate-limited" | "signup-closed" | "network" | "unknown";

export type SaveResult = { ok: true } | { ok: false; error: SaveErrorKind };

export const SAVE_COPY = {
  emailTitle: "Keep your progress",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  sendCode: "Send code",
  notNow: "Not now",
  howWeUseEmail: "How we use your email",
  codeTitle: "Check your email",
  codeLabel: "6-digit code",
  codeHint: "Type the code, it checks itself.",
  saved: "Saved. Your progress now follows you.",
  resend: "Send a new code",
  differentEmail: "Use a different email",
  back: "Back",
} as const;

export function emailSubLine(phraseCount?: number): string {
  if (phraseCount === undefined) {
    return "Your progress is saved on this device only. Add your email and it follows you to any phone, tablet or computer.";
  }
  return `Your first ${String(phraseCount)} phrases are saved on this device only. Add your email and they follow you to any phone, tablet or computer.`;
}

/** The email step's sub-line in log-in mode. */
export const LOGIN_SUB_LINE =
  "Enter the email you saved your progress with. We'll send you a 6-digit code.";

export function codeSubLine(email: string): string {
  return `We sent a 6-digit code to ${email}. It works for 10 minutes.`;
}

/** "Send a new code in 0:42". */
export function resendIn(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${SAVE_COPY.resend} in ${String(m)}:${s}`;
}

export const ERROR_COPY: Record<SaveErrorKind, string> = {
  wrong: "That code doesn't match. Check the email and try again.",
  expired: "This code has expired. Send a new code.",
  "too-many-tries": "Too many tries with this code. Send a new code.",
  "rate-limited": "Too many codes sent. Try again in a few minutes.",
  "signup-closed":
    "There's no account with this email yet. Veidi is invite-only for now, ask the person who shared it for a link.",
  network: "No connection. Check your internet and try again.",
  unknown: "That didn't work. Try again in a moment.",
};

/** The delete-account dialog in settings. */
export const DELETE_ACCOUNT_COPY = {
  title: "Delete your account?",
  body: "Your progress, settings and reports are removed right away. This can't be undone.",
  confirm: "Delete my account",
  cancel: "Cancel",
  error: "Your account wasn't deleted. Check your connection and try again.",
} as const;

/** The log out dialog in settings; `{n}` in `bodyMany` is the number of unsent answers. */
export const LOG_OUT_COPY = {
  title: "Log out?",
  bodyOne: "1 answer isn't saved yet. If you log out now, it will be lost.",
  bodyMany: "{n} answers aren't saved yet. If you log out now, they will be lost.",
  bodyUnknown: "Some answers may not be saved yet. If you log out now, they will be lost.",
  confirm: "Log out anyway",
  cancel: "Stay",
  offline: "Logging out needs a connection. Try again when you're online.",
} as const;
