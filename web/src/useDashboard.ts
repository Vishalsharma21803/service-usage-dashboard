import { useCallback, useEffect, useState } from "react";
import { get, type Alerts, type DataIssue, type Overview, type UsageRow } from "./api.ts";
import type { Filters } from "./useFilters.ts";

export interface Dashboard {
  overview: Overview;
  alerts: Alerts;
  issues: DataIssue[];
  /** Daily rows for the chosen period and the one before it, so charts show the change. */
  daily: UsageRow[];
}

async function load(filters: Filters, signal: AbortSignal): Promise<Dashboard> {
  const [overview, alerts, issues] = await Promise.all([
    get<Overview>("overview", { ...filters }, signal),
    get<Alerts>("alerts", {}, signal),
    get<DataIssue[]>("data-issues", {}, signal),
  ]);
  const daily = await get<UsageRow[]>(
    "usage",
    {
      service: filters.service,
      from: overview.previous?.from ?? overview.period.from,
      to: overview.period.to,
    },
    signal,
  );
  return { overview, alerts, issues, daily };
}

/** Loads the page's data. The last good result stays available while a new one loads. */
export function useDashboard(filters: Filters) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    load(filters, controller.signal)
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Could not load the data.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, error, loading, retry };
}
