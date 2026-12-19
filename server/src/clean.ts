import { addDays, isDate, median } from "./stats.ts";
import type { DataIssue, RawRow, UsageRow } from "./types.ts";

export interface CleanResult {
  rows: UsageRow[];
  issues: DataIssue[];
}

/** A service's typical day, used to judge which service a suspicious row belongs to. */
interface Profile {
  requests: number;
  p95: number;
  costPerRequest: number;
}

const key = (date: string, service: string) => `${date}|${service}`;
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

function isUsable(row: RawRow): boolean {
  return (
    isDate(row.date) &&
    typeof row.service === "string" &&
    row.service.trim() !== "" &&
    isCount(row.requests) &&
    isCount(row.errors) &&
    row.errors <= row.requests
  );
}

function buildProfiles(rows: RawRow[]): Map<string, Profile> {
  const byService = Map.groupBy(rows, (row) => row.service);
  return new Map(
    [...byService].map(([service, own]) => {
      const priced = own.filter((row) => row.cost_usd >= 0 && row.requests > 0);
      return [
        service,
        {
          requests: median(own.map((row) => row.requests)) ?? 0,
          p95: median(own.flatMap((row) => row.p95_ms ?? [])) ?? 0,
          costPerRequest: median(priced.map((row) => row.cost_usd / row.requests)) ?? 0,
        },
      ];
    }),
  );
}

/** How far a row is from a service's typical day. 0 is a perfect match. */
function distance(row: RawRow, profile: Profile): number {
  const gap = (actual: number, typical: number) =>
    actual > 0 && typical > 0 ? Math.abs(Math.log(actual / typical)) : 0;
  return (
    gap(row.requests, profile.requests) +
    gap(row.p95_ms ?? 0, profile.p95) +
    gap(row.requests > 0 ? row.cost_usd / row.requests : 0, profile.costPerRequest)
  );
}

const describe = (row: RawRow) =>
  `${row.requests.toLocaleString("en-US")} requests, p95 ${row.p95_ms ?? "missing"} ms, cost ${row.cost_usd}`;

/**
 * Turns the raw file into exactly one trustworthy row per service per day, and
 * records every change made along the way. Never mutates its input.
 */
export function clean(raw: RawRow[]): CleanResult {
  const issues: DataIssue[] = [];

  // 1. Drop rows that cannot be read at all.
  const usable = raw.filter((row) => {
    if (isUsable(row)) return true;
    issues.push({
      kind: "invalid",
      date: String(row.date),
      service: String(row.service),
      found: JSON.stringify(row),
      action: "Left out of every figure.",
      reason: "The date, service or counts cannot be read.",
      inferred: false,
    });
    return false;
  });

  // 2. A correctly spelled name is lower case. Rows that already comply claim their
  //    day first, so an oddly spelled row can never displace a good one.
  const canonical = (name: string) => name.trim().toLowerCase();
  const tidy = usable.filter((row) => row.service === canonical(row.service));
  const odd = usable.filter((row) => row.service !== canonical(row.service));

  const kept = new Map<string, RawRow>();
  for (const row of [...tidy, ...odd.map((row) => ({ ...row, service: canonical(row.service) }))]) {
    const existing = kept.get(key(row.date, row.service));
    if (!existing) {
      kept.set(key(row.date, row.service), row);
      continue;
    }

    // 3. Same service, same day, same numbers: a plain duplicate.
    if (JSON.stringify(existing) === JSON.stringify(row)) {
      issues.push({
        kind: "duplicate",
        date: row.date,
        service: row.service,
        found: "The same row appears twice.",
        action: "Counted once.",
        reason: "Every value is identical, so counting both would double that day.",
        inferred: false,
      });
      continue;
    }

    // 4. Same service, same day, different numbers: one of them is mislabelled.
    const profiles = buildProfiles(tidy);
    const claimed = profiles.get(row.service);
    const reported = new Set(usable.filter((r) => r.date === row.date).map((r) => canonical(r.service)));
    const better = [...profiles]
      .filter(([service]) => !reported.has(service))
      .map(([service, profile]) => ({ service, score: distance(row, profile) }))
      .sort((a, b) => a.score - b.score)[0];

    if (claimed && better && better.score < distance(row, claimed)) {
      kept.set(key(row.date, better.service), { ...row, service: better.service });
      issues.push({
        kind: "wrong_service",
        date: row.date,
        service: better.service,
        found: `A second ${row.service} row: ${describe(row)}.`,
        action: `Counted as ${better.service}.`,
        reason: `${row.service} already has a row that day and ${better.service} has none. The traffic, latency and cost all match ${better.service}.`,
        inferred: true,
      });
    } else {
      issues.push({
        kind: "conflict",
        date: row.date,
        service: row.service,
        found: `A second, different row: ${describe(row)}.`,
        action: "Left out of every figure.",
        reason: "Two rows disagree and nothing in the data shows where the second one belongs.",
        inferred: true,
      });
    }
  }

  // 5. Values that are missing or impossible become null, so they are never read as zero.
  const rows = [...kept.values()].map((row): UsageRow => {
    const badCost = !Number.isFinite(row.cost_usd) || row.cost_usd < 0;
    const badP95 = !Number.isFinite(row.p95_ms) || (row.p95_ms as number) < 0;
    if (badCost) {
      const negative = Number.isFinite(row.cost_usd);
      issues.push({
        kind: negative ? "negative_cost" : "missing_cost",
        date: row.date,
        service: row.service,
        found: negative ? `Cost of ${row.cost_usd}.` : "No cost.",
        action: "Cost treated as not recorded. The rest of the row is kept.",
        reason: negative
          ? "A day of usage cannot cost less than nothing. It may be a flipped sign or a refund, and the file does not say which."
          : "Zero would look like a free day.",
        inferred: false,
      });
    }
    if (badP95) {
      issues.push({
        kind: "missing_p95",
        date: row.date,
        service: row.service,
        found: "No p95 latency.",
        action: "Shown as a gap and skipped in medians.",
        reason: "Zero would look like a very fast day.",
        inferred: false,
      });
    }
    return { ...row, cost_usd: badCost ? null : row.cost_usd, p95_ms: badP95 ? null : row.p95_ms };
  });

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));

  // 6. Say so if any service still has no row for a day.
  const first = rows[0]?.date;
  const last = rows.at(-1)?.date;
  if (first && last) {
    const present = new Set(rows.map((row) => key(row.date, row.service)));
    const services = new Set(rows.map((row) => row.service));
    for (let date = first; date <= last; date = addDays(date, 1)) {
      for (const service of services) {
        if (present.has(key(date, service))) continue;
        issues.push({
          kind: "missing_day",
          date,
          service,
          found: "No row for this day.",
          action: "Shown as a gap.",
          reason: "Nothing in the file can fill it.",
          inferred: false,
        });
      }
    }
  }

  issues.sort((a, b) => a.date.localeCompare(b.date));
  return { rows, issues };
}
