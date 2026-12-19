export interface Period {
  from: string;
  to: string;
}

export interface Totals {
  requests: number;
  errors: number;
  errorRate: number | null;
  p95: number | null;
  cost: number | null;
  costMissing: number;
}

export interface Comparison {
  now: Totals;
  before: Totals | null;
  change: { requests: number | null; errors: number | null; cost: number | null };
}

export interface ServiceSummary extends Comparison {
  service: string;
  region: string;
}

export interface Overview {
  data: Period & { services: string[] };
  period: Period;
  previous: Period | null;
  service: string | null;
  total: Comparison;
  services: ServiceSummary[];
}

export interface Alert {
  service: string;
  since: string | null;
  now: Totals;
  before: Totals;
  requestsChange: number | null;
  costChange: number | null;
  shareOfErrors: number;
}

export interface Alerts {
  worseRatio: number;
  serviceCount: number;
  alerts: Alert[];
}

export interface UsageRow {
  date: string;
  service: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}

export interface DataIssue {
  kind: string;
  date: string;
  service: string;
  found: string;
  action: string;
  reason: string;
  inferred: boolean;
}

export async function get<T>(
  path: string,
  params: Record<string, string | null | undefined> = {},
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value) query.set(name, value);
  const response = await fetch(`/api/${path}${query.size ? `?${query}` : ""}`, { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? "The server did not answer as expected.");
  return body as T;
}
