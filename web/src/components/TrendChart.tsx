import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Period, UsageRow } from "../api.ts";
import { day, dayWithWeekday } from "../format.ts";

interface Props {
  title: string;
  note: string;
  rows: UsageRow[];
  value: (row: UsageRow) => number | null;
  format: (value: number | null) => string;
  axisFormat: (value: number) => string;
  period: Period;
  worse: Set<string>;
}

/** One day: its date plus a value per service. */
type Point = { date: string; [service: string]: number | string | null };

function pivot(rows: UsageRow[], value: Props["value"]): Point[] {
  const points = new Map<string, Point>();
  for (const row of rows) {
    const point: Point = points.get(row.date) ?? { date: row.date };
    point[row.service] = value(row);
    points.set(row.date, point);
  }
  return [...points.values()];
}

/** Evenly spaced round numbers from zero to just above the highest value. */
function roundTicks(highest: number): number[] {
  if (highest <= 0) return [0, 1];
  const rough = highest / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((size) => size * magnitude).find((size) => size >= rough)!;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}

/** A day with gaps on both sides has no line to belong to, so it needs a dot to be seen. */
const isIsolated = (points: Point[], index: number, service: string) =>
  points[index]?.[service] != null && points[index - 1]?.[service] == null && points[index + 1]?.[service] == null;

const HEIGHT = 236;
const TOP = 10;
const X_AXIS = 30;
const LABEL_GAP = 14;

/**
 * Names lines at their right-hand end. Flagged services come first, then the rest from
 * the top down. A name that would overlap one already placed is left to the tooltip.
 */
function namedLines(last: Point | undefined, ordered: string[], worse: Set<string>, top: number): Set<string> {
  const placed: number[] = [];
  const named = new Set<string>();
  const ends = ordered
    .map((service) => ({ service, end: last?.[service] }))
    .filter((line): line is { service: string; end: number } => typeof line.end === "number")
    .sort((a, b) => Number(worse.has(b.service)) - Number(worse.has(a.service)) || b.end - a.end);
  for (const { service, end } of ends) {
    const y = (end / top) * (HEIGHT - TOP - X_AXIS);
    if (placed.some((other) => Math.abs(other - y) < LABEL_GAP)) continue;
    placed.push(y);
    named.add(service);
  }
  return named;
}

export function TrendChart({ title, note, rows, value, format, axisFormat, period, worse }: Props) {
  const points = pivot(rows, value);
  const services = [...new Set(rows.map((row) => row.service))];
  const single = services.length === 1;
  // Draw the services that matter last, so they sit on top.
  const ordered = services.sort((a, b) => Number(worse.has(a)) - Number(worse.has(b)));
  const colour = (service: string) =>
    worse.has(service) ? "var(--alert)" : single ? "var(--ink)" : "var(--line-quiet)";
  const ticks = roundTicks(Math.max(0, ...rows.map((row) => value(row) ?? 0)));
  const named = single ? new Set<string>() : namedLines(points.at(-1), ordered, worse, ticks.at(-1)!);
  // A single day has no width to shade. It is always the last point.
  const showsEarlier = points.length > 0 && points[0]!.date < period.from && period.from < period.to;

  return (
    <figure className="panel chart">
      <figcaption>
        <h2>{title}</h2>
        <p>{note}</p>
      </figcaption>
      <div className="plot">
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <LineChart data={points} margin={{ top: TOP, right: single ? 24 : 88, bottom: 0, left: 0 }} accessibilityLayer title={`${title}, by day`}>
            {showsEarlier && <ReferenceArea x1={period.from} x2={period.to} fill="var(--accent)" fillOpacity={0.07} ifOverflow="hidden" />}
            <CartesianGrid vertical={false} stroke="var(--rule)" />
            <XAxis dataKey="date" height={X_AXIS} tickFormatter={day} minTickGap={28} tick={{ fill: "var(--muted)" }} tickLine={false} axisLine={{ stroke: "var(--rule-strong)" }} tickMargin={8} />
            <YAxis width={60} tickFormatter={axisFormat} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)" }} ticks={ticks} domain={[0, ticks.at(-1)!]} />
            <Tooltip
              cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
              isAnimationActive={false}
              content={({ active, label }) => {
                const point = active ? points.find((item) => item.date === label) : undefined;
                if (!point) return null;
                const entries = ordered
                  .map((service) => ({ service, amount: (point[service] as number | null | undefined) ?? null }))
                  .sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
                return (
                  <div className="tooltip">
                    <p>{dayWithWeekday(point.date)}</p>
                    <ul>
                      {entries.map(({ service, amount }) => (
                        <li key={service}>
                          <i style={{ background: colour(service) }} />
                          <b>{format(amount)}</b>
                          <span>{service}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }}
            />
            {ordered.map((service) => (
              <Line
                key={service}
                dataKey={service}
                type="linear"
                stroke={colour(service)}
                strokeWidth={worse.has(service) || single ? 2.25 : 1.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={({ key, cx, cy, index }) =>
                  isIsolated(points, index, service) ? <circle key={key} cx={cx} cy={cy} r={3} fill={colour(service)} /> : <g key={key} />
                }
                activeDot={{ r: 4, fill: colour(service), stroke: "var(--panel)", strokeWidth: 2 }}
                label={({ x, y, index }) =>
                  index === points.length - 1 && named.has(service) ? (
                    <text x={Number(x) + 8} y={Number(y) + 4} className={worse.has(service) ? "line-name is-worse" : "line-name"}>
                      {service}
                    </text>
                  ) : null
                }
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {showsEarlier && (
        <p className="legend">
          <i />
          Chosen dates{single ? "" : ". Point at any day to see every service."}
        </p>
      )}
    </figure>
  );
}
