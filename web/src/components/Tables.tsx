import { useRef, useState } from "react";
import type { Overview, ServiceSummary, UsageRow } from "../api.ts";
import { compact, count, dayWithWeekday, money, moneyExact, ms, percent, trend } from "../format.ts";
import { Sparkline } from "./Sparkline.tsx";
import { Status } from "./Status.tsx";

interface ServiceTableProps {
  overview: Overview;
  /** Daily rows for every service, for the trend column. */
  daily: UsageRow[];
  worse: Set<string>;
  worseRatio: number;
  onSelect: (service: string) => void;
}

/** Highlights the value that makes a service count as getting worse. */
const rose = (now: number | null, before: number | null | undefined, ratio: number) =>
  now !== null && before && now / before >= ratio ? "is-worse" : undefined;

const errorRate = (row: UsageRow) => (row.requests > 0 ? row.errors / row.requests : null);

/** Every word typed must appear in the service's name, region or status. */
function matches({ service, region }: ServiceSummary, isWorse: boolean, search: string): boolean {
  const text = `${service} ${region} ${isWorse ? "getting worse" : "steady"}`.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

export function ServiceTable({ overview, daily, worse, worseRatio, onSelect }: ServiceTableProps) {
  const [search, setSearch] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const found = overview.services.filter((row) => matches(row, worse.has(row.service), search));
  // One scale for every row, so a steady service looks flat next to a failing one.
  const highest = Math.max(0, ...daily.map((row) => errorRate(row) ?? 0));
  const rows = found.sort(
    (a, b) =>
      Number(worse.has(b.service)) - Number(worse.has(a.service)) ||
      (b.now.errorRate ?? 0) - (a.now.errorRate ?? 0),
  );

  function clearSearch() {
    setSearch("");
    searchBox.current?.focus();
  }

  return (
    <section className="panel table-section">
      <header>
        <div>
          <h2>Compare services</h2>
          <p role="status">
            {search.trim() ? `${rows.length} of ${overview.services.length} services match.` : "Getting worse first, then the highest error rate."}
          </p>
        </div>
        <label className="search">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.25" />
            <path d="m13 13 3.5 3.5" />
          </svg>
          <input ref={searchBox} type="search" aria-label="Search services" placeholder="Search name, region or status" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </header>
      {rows.length === 0 && (
        <div className="empty">
          <p>No service matches “{search.trim()}”.</p>
          <button type="button" className="button" onClick={clearSearch}>Clear search</button>
        </div>
      )}
      <table hidden={rows.length === 0}>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col" className="optional">Status</th>
            <th scope="col" className="trend">Error trend</th>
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
              <td className="trend">
                <Sparkline values={daily.filter((row) => row.service === service).map(errorRate)} highest={highest} worse={worse.has(service)} />
              </td>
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
    <section className="panel table-section">
      <header>
        <div>
          <h2>{service}, day by day</h2>
          <p>Newest first, for the chosen dates.</p>
        </div>
      </header>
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
              <td className="number"><b>{percent(errorRate(row))}</b></td>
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
