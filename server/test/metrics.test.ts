import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, findAlerts, totals } from "../src/metrics.ts";
import { addDays } from "../src/stats.ts";
import type { UsageRow } from "../src/types.ts";

const START = "2026-10-01";

/** Thirty ordinary days for one service, with changes applied to chosen days. */
function month(service: string, change: (day: number) => Partial<UsageRow> = () => ({})): UsageRow[] {
  return Array.from({ length: 30 }, (_, day) => ({
    date: addDays(START, day),
    service,
    region: "eu-west-1",
    requests: 1000,
    errors: 10,
    p95_ms: 100,
    cost_usd: 5,
    ...change(day),
  }));
}

test("flags a service whose errors rise, with the day it began, and leaves a steady one alone", () => {
  const rows = [...month("steady"), ...month("failing", (day) => (day >= 21 ? { errors: 40 } : {}))];
  const alerts = findAlerts(rows, "2026-10-30");
  assert.deepEqual(
    alerts.map(({ service, since }) => ({ service, since })),
    [{ service: "failing", since: "2026-10-22" }],
  );
});

test("flags a service that only gets slower", () => {
  const rows = month("slow", (day) => (day >= 23 ? { p95_ms: 140 } : {}));
  assert.equal(findAlerts(rows, "2026-10-30").length, 1);
});

test("does not flag a service that only gets busier", () => {
  const rows = month("busy", (day) => (day >= 23 ? { requests: 3000, errors: 30 } : {}));
  assert.deepEqual(findAlerts(rows, "2026-10-30"), []);
});

test("works out error rate from totals, so a quiet day does not count as much as a busy one", () => {
  const rows = month("mixed").slice(0, 2);
  rows[0] = { ...rows[0]!, requests: 9000, errors: 0 };
  rows[1] = { ...rows[1]!, requests: 1000, errors: 100 };
  assert.equal(totals(rows).errorRate, 0.01);
});

test("compares totals only over whole weeks, and cost only when none is missing", () => {
  const rows = month("gappy", (day) => (day === 20 ? { cost_usd: null } : {}));
  const week = compare(rows, { from: "2026-10-24", to: "2026-10-30" }, START);
  assert.equal(week.change.errors, 0);
  assert.equal(week.change.cost, null);

  const tenDays = compare(rows, { from: "2026-10-21", to: "2026-10-30" }, START);
  assert.equal(tenDays.change.errors, null);

  const noEarlierData = compare(rows, { from: START, to: "2026-10-30" }, START);
  assert.equal(noEarlierData.before, null);
});
