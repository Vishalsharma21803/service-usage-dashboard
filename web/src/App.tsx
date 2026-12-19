import { useMemo } from "react";
import { AlertPanel } from "./components/AlertPanel.tsx";
import { DataNotes } from "./components/DataNotes.tsx";
import { Figures } from "./components/Figures.tsx";
import { RangeFilter } from "./components/RangeFilter.tsx";
import { ServiceFilter } from "./components/ServiceFilter.tsx";
import { DailyTable, ServiceTable } from "./components/Tables.tsx";
import { ThemeToggle } from "./components/ThemeToggle.tsx";
import { TrendChart } from "./components/TrendChart.tsx";
import type { UsageRow } from "./api.ts";
import { count, dayLong, ms, percent } from "./format.ts";
import { useDashboard } from "./useDashboard.ts";
import { useFilters } from "./useFilters.ts";

const errorRate = (row: UsageRow) => (row.requests > 0 ? row.errors / row.requests : null);
const latency = (row: UsageRow) => row.p95_ms;

export function App() {
  const [filters, setFilters] = useFilters();
  const { data, error, loading, retry } = useDashboard(filters);
  const worse = useMemo(() => new Set(data?.alerts.alerts.map((alert) => alert.service)), [data]);
  const selectService = (service: string | null) => setFilters({ service });

  return (
    <div className="layout">
      <aside className="sidebar">
        <p className="brand">Service usage</p>
        {data && (
          <ServiceFilter services={data.overview.data.services} worse={worse} selected={filters.service} onSelect={selectService} />
        )}
      </aside>

      <main>
        <header className="page-head">
          <div>
            <h1>Morning check</h1>
            <p className="subtitle">{data ? `Data up to ${dayLong(data.overview.data.to)}` : error ? "No figures to show" : "Loading the latest figures"}</p>
          </div>
          <ThemeToggle />
        </header>

        {error && (
          <div className="problem" role="alert">
            <p>
              <b>The figures could not be loaded.</b> {error}
            </p>
            <button type="button" onClick={retry}>Try again</button>
            <button type="button" onClick={() => setFilters({ service: null, from: null, to: null })}>Clear filters</button>
          </div>
        )}

        {!data && loading && (
          <div className="skeleton" aria-hidden="true">
            <div />
            <div />
            <div />
          </div>
        )}

        {data && (
          <div className={loading ? "content is-loading" : "content"} aria-busy={loading}>
            <AlertPanel alerts={data.alerts} selected={filters.service} onSelect={selectService} />
            <RangeFilter period={data.overview.period} bounds={data.overview.data} onChange={setFilters} />
            <Figures overview={data.overview} alerts={data.alerts} />
            <div className="charts">
              <TrendChart
                title="Error rate"
                note="Share of requests that failed each day."
                rows={data.daily}
                value={errorRate}
                format={percent}
                axisFormat={(value) => `${Number((value * 100).toFixed(3))}%`}
                period={data.overview.period}
                worse={worse}
              />
              <TrendChart
                title="p95 latency"
                note="95% of requests finished faster than this."
                rows={data.daily}
                value={latency}
                format={ms}
                axisFormat={(value) => (value === 0 ? "0" : `${count(value)} ms`)}
                period={data.overview.period}
                worse={worse}
              />
            </div>
            {data.overview.service ? (
              <DailyTable
                service={data.overview.service}
                rows={data.daily.filter((row) => row.date >= data.overview.period.from)}
              />
            ) : (
              <ServiceTable overview={data.overview} worse={worse} worseRatio={data.alerts.worseRatio} onSelect={selectService} />
            )}
            <DataNotes issues={data.issues} />
            <p className="method">
              “Getting worse” means the error rate or typical p95 over the latest 7 days is at least {data.alerts.worseRatio} times
              the 7 days before. Typical p95 is the middle value of the daily readings.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
