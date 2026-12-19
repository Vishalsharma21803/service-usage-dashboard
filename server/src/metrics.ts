import { addDays, daysInclusive, median, sum } from "./stats.ts";
import type { UsageRow } from "./types.ts";

/** A service is flagged when errors or latency reach this multiple of the week before. */
export const WORSE_RATIO = 1.3;
const WEEK = 7;
/** The first two weeks of data stand in for "normal" when dating the start of a problem. */
const BASELINE_DAYS = 14;

export interface Period {
  from: string;
  to: string;
}

export interface Totals {
  requests: number;
  errors: number;
  /** Total errors / total requests. Averaging daily rates would over-weight quiet days. */
  errorRate: number | null;
  /** Median of the daily p95 values. Percentiles cannot be added up or averaged exactly. */
  p95: number | null;
  /** null when no day in the period has a usable cost. */
  cost: number | null;
  /** Service-days with no usable cost, so a total can say it is incomplete. */
  costMissing: number;
}

export function totals(rows: UsageRow[]): Totals {
  const requests = sum(rows.map((row) => row.requests));
  const errors = sum(rows.map((row) => row.errors));
  const costs = rows.flatMap((row) => row.cost_usd ?? []);
  return {
    requests,
    errors,
    errorRate: requests > 0 ? errors / requests : null,
    p95: median(rows.flatMap((row) => row.p95_ms ?? [])),
    cost: costs.length > 0 ? sum(costs) : null,
    costMissing: rows.length - costs.length,
  };
}

const inPeriod = (rows: UsageRow[], { from, to }: Period) =>
  rows.filter((row) => row.date >= from && row.date <= to);

/** The period of the same length that ends the day before this one starts. */
export function previousPeriod({ from, to }: Period): Period {
  return { from: addDays(from, -daysInclusive(from, to)), to: addDays(from, -1) };
}

/** Relative change, e.g. 0.25 for +25%. null when there is nothing to compare with. */
export function change(now: number | null, before: number | null): number | null {
  return now === null || before === null || before === 0 ? null : now / before - 1;
}

export interface Comparison {
  now: Totals;
  before: Totals | null;
  change: { requests: number | null; errors: number | null; cost: number | null };
}

/**
 * Compares a period with the one before it.
 * - No earlier data: no comparison, rather than a misleading 0%.
 * - Not whole weeks: rates still compare, but totals do not, because weekends are
 *   about 40% quieter and the two periods would hold different numbers of them.
 * - A cost reading is missing on either side: cost totals do not compare.
 */
export function compare(rows: UsageRow[], period: Period, dataFrom: string): Comparison {
  const now = totals(inPeriod(rows, period));
  const previous = previousPeriod(period);
  if (previous.from < dataFrom) {
    return { now, before: null, change: { requests: null, errors: null, cost: null } };
  }
  const before = totals(inPeriod(rows, previous));
  const wholeWeeks = daysInclusive(period.from, period.to) % WEEK === 0;
  const costComplete = now.costMissing === 0 && before.costMissing === 0;
  return {
    now,
    before,
    change: {
      requests: wholeWeeks ? change(now.requests, before.requests) : null,
      errors: wholeWeeks ? change(now.errors, before.errors) : null,
      cost: wholeWeeks && costComplete ? change(now.cost, before.cost) : null,
    },
  };
}

export interface Alert {
  service: string;
  since: string | null;
  now: Totals;
  before: Totals;
  errorRatio: number | null;
  p95Ratio: number | null;
  requestsChange: number | null;
  costChange: number | null;
  /** This service's share of every failed request in the last 7 days. */
  shareOfErrors: number;
}

/** First day of the unbroken run, up to the latest day, spent above normal. */
function worseSince(rows: UsageRow[]): string | null {
  const baseline = totals(rows.slice(0, BASELINE_DAYS));
  let since: string | null = null;
  for (const row of rows.toReversed()) {
    const errorsHigh = baseline.errorRate !== null && row.errors / row.requests >= baseline.errorRate * WORSE_RATIO;
    const slow = baseline.p95 !== null && row.p95_ms !== null && row.p95_ms >= baseline.p95 * WORSE_RATIO;
    if (!errorsHigh && !slow) break;
    since = row.date;
  }
  return since;
}

/** Services whose last 7 days are clearly worse than the 7 before, worst first. */
export function findAlerts(rows: UsageRow[], latest: string): Alert[] {
  const week: Period = { from: addDays(latest, 1 - WEEK), to: latest };
  const allErrors = totals(inPeriod(rows, week)).errors;
  const alerts: Alert[] = [];

  for (const [service, own] of Map.groupBy(rows, (row) => row.service)) {
    const now = totals(inPeriod(own, week));
    const before = totals(inPeriod(own, previousPeriod(week)));
    const ratio = (a: number | null, b: number | null) => (a !== null && b ? a / b : null);
    const errorRatio = ratio(now.errorRate, before.errorRate);
    const p95Ratio = ratio(now.p95, before.p95);
    if (Math.max(errorRatio ?? 0, p95Ratio ?? 0) < WORSE_RATIO) continue;
    alerts.push({
      service,
      since: worseSince(own),
      now,
      before,
      errorRatio,
      p95Ratio,
      requestsChange: change(now.requests, before.requests),
      costChange: now.costMissing || before.costMissing ? null : change(now.cost, before.cost),
      shareOfErrors: allErrors > 0 ? now.errors / allErrors : 0,
    });
  }

  const severity = (alert: Alert) => Math.max(alert.errorRatio ?? 0, alert.p95Ratio ?? 0);
  return alerts.sort((a, b) => severity(b) - severity(a));
}
