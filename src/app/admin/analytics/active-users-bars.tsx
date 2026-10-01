"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { DailyActiveUsers } from "@/server/admin/analytics";

const LABEL = "Daily active users, 30 days";

// "2026-09-07" -> "Sep 7". The string is read as UTC midnight and printed in UTC, so the
// day never shifts with the viewer's time zone.
function formatDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

const TICK = { fill: "var(--ink-2)", fontSize: 12 };

export function ActiveUsersBars({ data }: { data: DailyActiveUsers[] }) {
  return (
    <div>
      <div role="img" aria-label={LABEL} className="h-50 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--rule)" />
            <XAxis
              dataKey="day"
              tickFormatter={formatDay}
              interval={6}
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--rule)" }}
            />
            <YAxis allowDecimals={false} width={28} tick={TICK} tickLine={false} axisLine={false} />
            <Tooltip
              labelFormatter={(day) => (typeof day === "string" ? formatDay(day) : "")}
              formatter={(value) => [value, "Users"]}
              cursor={{ fill: "var(--brand-soft)" }}
              contentStyle={{
                background: "var(--paper)",
                border: "1px solid var(--rule)",
                borderRadius: 8,
                boxShadow: "none",
                color: "var(--ink)",
              }}
            />
            <Bar dataKey="users" fill="var(--brand)" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* A div carries sr-only: overflow and height don't clip a table itself. */}
      <div className="sr-only">
        <table>
          <caption>{LABEL}</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Users</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.day}>
                <th scope="row">{formatDay(row.day)}</th>
                <td>{row.users}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
