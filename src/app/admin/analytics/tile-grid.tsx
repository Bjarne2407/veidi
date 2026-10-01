import type { AnalyticsTiles } from "@/server/admin/analytics";

const TILES: { label: string; key: keyof AnalyticsTiles }[] = [
  { label: "Users", key: "users" },
  { label: "Active today", key: "activeToday" },
  { label: "Active 7 days", key: "active7Days" },
  { label: "Answers today", key: "answersToday" },
  { label: "Open reports", key: "openReports" },
];

export function TileGrid({ tiles }: { tiles: AnalyticsTiles }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {TILES.map(({ label, key }) => (
        <div key={key} className="min-w-0 rounded-lg bg-paper-2 px-4 py-4">
          <dt className="text-ink-2">{label}</dt>
          <dd className="text-2xl font-semibold text-ink">{tiles[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
