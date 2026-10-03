"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { DailyOverview } from "@/server/admin/overview-daily";

import { type AnswersMode, MODE_TITLE } from "./answers-mode";

// "2026-09-07" -> "7 Sep". The string is read as UTC midnight and printed in UTC, so the
// day never shifts with the viewer's time zone. The month comes from en-US ("Sep", not
// the en-GB "Sept").
export function formatDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const month = date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  return `${date.getUTCDate()} ${month}`;
}

// The tooltip's title: the day as "30 Sep".
export const tooltipLabel = (day: unknown): string =>
  typeof day === "string" ? formatDay(day) : "";

const COLUMNS: Record<AnswersMode, { key: keyof DailyOverview; label: string }[]> = {
  answers: [
    { key: "right", label: "Right" },
    { key: "wrong", label: "Wrong" },
  ],
  people: [{ key: "people", label: "People" }],
  minutes: [{ key: "minutes", label: "Minutes" }],
};

const TOOLTIP = {
  background: "var(--paper)",
  border: "1px solid var(--rule)",
  borderRadius: 8,
  boxShadow: "none",
  color: "var(--ink)",
};

const TICK = { fill: "var(--ink-2)", fontSize: 12 };

export function AnswersBars({ data, mode }: { data: DailyOverview[]; mode: AnswersMode }) {
  const title = MODE_TITLE[mode];
  const columns = COLUMNS[mode];
  return (
    <div>
      <div role="img" aria-label={title} className="h-[150px] w-full lg:h-[212px]">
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
            <YAxis allowDecimals={false} width={40} tick={TICK} tickLine={false} axisLine={false} />
            <Tooltip
              labelFormatter={tooltipLabel}
              cursor={{ fill: "var(--brand-soft)" }}
              contentStyle={TOOLTIP}
            />
            {mode === "answers" ? (
              <>
                <Bar
                  dataKey="right"
                  name="Right"
                  stackId="answers"
                  fill="var(--brand)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="wrong"
                  name="Wrong"
                  stackId="answers"
                  fill="var(--wrong)"
                  isAnimationActive={false}
                />
              </>
            ) : (
              <Bar
                dataKey={mode}
                name={columns[0]?.label ?? ""}
                fill="var(--brand)"
                isAnimationActive={false}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ReaderTable title={title} columns={columns} data={data} />
    </div>
  );
}

function ReaderTable({
  title,
  columns,
  data,
}: {
  title: string;
  columns: { key: keyof DailyOverview; label: string }[];
  data: DailyOverview[];
}) {
  // A div carries sr-only: overflow and height don't clip a table itself.
  return (
    <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {columns.map((c) => (
              <th key={c.key} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.day}>
              <th scope="row">{formatDay(row.day)}</th>
              {columns.map((c) => (
                <td key={c.key}>{row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
