import type { SignupMode } from "@/contracts/api";

import { AccessSwitch } from "../access-switch";
import { AdminPanel } from "../parts/admin-panel";

export function SignUpPanel({ mode, className }: { mode: SignupMode; className: string }) {
  return (
    <AdminPanel title="Anyone can sign up" className={className}>
      <AccessSwitch mode={mode} />
      <p className="text-ink-2 mt-1.5 text-sm">
        Off: only people with an invite link can start. Turning it on asks you to confirm.
      </p>
    </AdminPanel>
  );
}
