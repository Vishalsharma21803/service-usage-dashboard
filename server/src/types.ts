/** One row as it appears in data/service-usage.json. */
export interface RawRow {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

/** One service on one day, after cleaning. null means "not recorded", never zero. */
export interface UsageRow {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}

export interface DataIssue {
  kind: "duplicate" | "wrong_service" | "negative_cost" | "missing_cost" | "missing_p95" | "invalid" | "conflict" | "missing_day";
  date: string;
  service: string;
  /** What the file said. */
  found: string;
  /** What we did about it. */
  action: string;
  /** Why that is the right call. */
  reason: string;
  /** True when the fix is our best reading of the evidence, not a certainty. */
  inferred: boolean;
}
