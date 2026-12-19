import type { Overview, UsageRow } from "../api.ts";
import { compact, count, dayWithWeekday, money, moneyExact, ms, percent, trend } from "../format.ts";
import { Status } from "./Status.tsx";

interface ServiceTableProps {
  overview: Overview;
  worse: Set<string>;
  worseRatio: number;
  onSelect: (service: string) => void;
}

/** Highlights the value that makes a service count as getting worse. */
const rose = (now: number | null, before: number | null | undefined, ratio: number) =>
  now !== null && before && now / before >= ratio ? "is-worse" : undefined;

export function ServiceTable({ overview, worse, worseRatio, onSelect }: ServiceTableProps) {
  const rows = [...overview.services].sort(
    (a, b) =>
      Number(worse.has(b.service)) - Number(worse.has(a.service)) ||
      (b.now.errorRate ?? 0) - (a.now.errorRate ?? 0),
  );

  return (
    <section className="table-section">
      <h2>All services</h2>
      <p>Services getting worse come first, then the highest error rate.</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col" className="optional">Status</th>
            <th scope="col" className="number">Error rate</th>
            <th scope="col" className="number">Typical p95</th>
            <th scope="col" className="number optional">Requests</th>
            <th scope="col" className="number optional">Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ service, region, now, before, change }) => (
            <tr key={service}>
              <th scope="row">
                <button type="button" onClick={() => onSelect(service)}>{service}</button>
                <small>{region}</small>
              </th>
              <td className="optional"><Status worse={worse.has(service)} /></td>
              <td className="number">
                <b className={worse.has(service) ? rose(now.errorRate, before?.errorRate, worseRatio) : undefined}>{percent(now.errorRate)}</b>
                {before && <small>was {percent(before.errorRate)}</small>}
              </td>
              <td className="number">
                <b className={worse.has(service) ? rose(now.p95, before?.p95, worseRatio) : undefined}>{ms(now.p95)}</b>
                {before && <small>was {ms(before.p95)}</small>}
              </td>
              <td className="number optional">
                {compact(now.requests)}
                {change.requests !== null && <small>{trend(change.requests)}</small>}
              </td>
              <td className="number optional">
                {money(now.cost)}
                {now.costMissing > 0 ? (
                  <small>{now.costMissing} {now.costMissing === 1 ? "day" : "days"} missing</small>
                ) : (
                  change.cost !== null && <small>{trend(change.cost)}</small>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Every daily figure for one service, newest first. */
export function DailyTable({ rows, service }: { rows: UsageRow[]; service: string }) {
  return (
    <section className="table-section">
      <h2>{service}, day by day</h2>
      <p>Newest first, for the chosen dates.</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col" className="number">Error rate</th>
            <th scope="col" className="number">p95</th>
            <th scope="col" className="number optional">Failed</th>
            <th scope="col" className="number optional">Requests</th>
            <th scope="col" className="number optional">Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.toReversed().map((row) => (
            <tr key={row.date}>
              <th scope="row">{dayWithWeekday(row.date)}</th>
              <td className="number"><b>{percent(row.requests > 0 ? row.errors / row.requests : null)}</b></td>
              <td className="number"><b>{row.p95_ms === null ? "not recorded" : ms(row.p95_ms)}</b></td>
              <td className="number optional">{count(row.errors)}</td>
              <td className="number optional">{count(row.requests)}</td>
              <td className="number optional">{moneyExact(row.cost_usd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
