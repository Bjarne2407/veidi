import { clientEnv } from "@/client/env";
import type { ReportContext } from "@/contracts/api";

// Contract maxima of reportContextSchema.
const MAX_TEXT = 500;
const MAX_VERSION = 64;

export interface ReportContextInput {
  itemId?: string | undefined;
  mode?: ReportContext["mode"] | undefined;
  answer?: string | undefined;
  path: string;
  appVersion?: string | undefined;
}

// Pathname only: a query or hash could carry an invite code or a token.
function pathnameOf(path: string): string {
  return path.split(/[?#]/)[0] ?? "";
}

// Always passes reportContextSchema. Optional keys are left out, not undefined (strict schema).
export function buildReportContext(input: ReportContextInput): ReportContext {
  const context: ReportContext = {
    path: pathnameOf(input.path).slice(0, MAX_TEXT),
    appVersion: (input.appVersion ?? clientEnv.NEXT_PUBLIC_COMMIT).slice(0, MAX_VERSION),
  };
  if (input.itemId !== undefined) context.itemId = input.itemId;
  if (input.mode !== undefined) context.mode = input.mode;
  if (input.answer !== undefined) context.answer = input.answer.slice(0, MAX_TEXT);
  return context;
}
