import type { SignupMode } from "@/contracts/api";
import { BUDGET_MAX } from "@/server/auth/send-budget";

import { AccessSwitch } from "../access-switch";

// The sign-up switch and today's code-mail count, shown under the navigation on every page.
export function StatusBox({ mode, mailToday }: { mode: SignupMode; mailToday: number }) {
  const share = Math.min(100, (mailToday / BUDGET_MAX) * 100);
  return (
    <div className="bg-paper-3 grid gap-1.5 rounded-tile p-3 text-sm">
      <AccessSwitch mode={mode} />
      <div>
        <p className="text-ink-2 text-xs">{`Mail today ${mailToday} of ${BUDGET_MAX}`}</p>
        <div className="bg-paper-2 mt-1 h-1.5 overflow-hidden rounded-pill">
          <div className="bg-brand h-full rounded-pill" style={{ width: `${share}%` }} />
        </div>
      </div>
    </div>
  );
}
