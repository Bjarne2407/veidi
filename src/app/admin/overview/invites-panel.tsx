import { AdminPanel } from "../parts/admin-panel";
import { TrackRow } from "../parts/track-row";

export interface InviteRow {
  id: string;
  label: string;
  uses: number;
  maxUses: number;
}

const SHOWN = 4;

// No empty text: neither the mockup nor the plan has one.
export function InvitesPanel({ invites }: { invites: InviteRow[] }) {
  return (
    <AdminPanel title="Invites" link={{ href: "/admin/invites", label: "New invite" }}>
      <ul>
        {invites.slice(0, SHOWN).map((v) => (
          <li
            key={v.id}
            className="border-rule border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0"
          >
            <TrackRow
              label={v.label}
              value={`${v.uses} of ${v.maxUses}${v.uses >= v.maxUses ? ", full" : ""}`}
              share={v.maxUses > 0 ? v.uses / v.maxUses : 0}
            />
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}
