import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { clean } from "../src/clean.ts";
import type { RawRow } from "../src/types.ts";

const raw: RawRow[] = JSON.parse(readFileSync(new URL("../../data/service-usage.json", import.meta.url), "utf8"));
const { rows, issues } = clean(raw);
const find = (date: string, service: string) => rows.find((row) => row.date === date && row.service === service);

test("leaves exactly one row per service per day", () => {
  assert.equal(raw.length, 241);
  assert.equal(rows.length, 8 * 30);
  assert.equal(new Set(rows.map((row) => `${row.date} ${row.service}`)).size, rows.length);
});

test("counts an identical duplicate once", () => {
  const copies = raw.filter((row) => row.date === "2026-10-12" && row.service === "payments-api");
  assert.equal(copies.length, 2);
  assert.equal(find("2026-10-12", "payments-api")?.requests, copies[0]?.requests);
});

test("gives the misnamed row to the service it matches, not the one it names", () => {
  const misnamed = raw.find((row) => row.service === "Payments-API");
  const named = raw.find((row) => row.date === "2026-10-19" && row.service === "payments-api");
  assert.equal(find("2026-10-19", "web-gateway")?.requests, misnamed?.requests);
  assert.equal(find("2026-10-19", "payments-api")?.requests, named?.requests);
});

test("never turns an impossible or missing value into zero", () => {
  assert.equal(find("2026-10-09", "search")?.cost_usd, null);
  assert.equal(find("2026-10-05", "media-resize")?.p95_ms, null);
  assert.equal(find("2026-10-15", "auth-api")?.p95_ms, null);
});

test("records every fix, and marks only the misnamed row as a best reading", () => {
  assert.deepEqual(
    issues.map((issue) => issue.kind),
    ["missing_p95", "negative_cost", "duplicate", "missing_p95", "wrong_service"],
  );
  assert.deepEqual(
    issues.filter((issue) => issue.inferred).map((issue) => issue.kind),
    ["wrong_service"],
  );
});
