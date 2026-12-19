import { useMemo } from "react";
import { AlertPanel } from "./components/AlertPanel.tsx";
import { DataNotes } from "./components/DataNotes.tsx";
import { Figures } from "./components/Figures.tsx";
import { Footer } from "./components/Footer.tsx";
import { RangeFilter } from "./components/RangeFilter.tsx";
import { Sidebar } from "./components/Sidebar.tsx";
import { Status } from "./components/Status.tsx";
import { DailyTable, ServiceTable } from "./components/Tables.tsx";
import { ThemeToggle } from "./components/ThemeToggle.tsx";
import { TrendChart } from "./components/TrendChart.tsx";
import type { Overview, UsageRow } from "./api.ts";
import { count, ms, percent, range } from "./format.ts";
import { useDashboard } from "./useDashboard.ts";
import { useFilters } from "./useFilters.ts";

const errorRate = (row: UsageRow) => (row.requests > 0 ? row.errors / row.requests : null);
const latency = (row: UsageRow) => row.p95_ms;

function describeDates({ period, previous }: Overview): string {
  const dates = range(period.from, period.to);
  return previous ? `${dates}, compared with ${range(previous.from, previous.to)}` : dates;
}

export function App() {
  const [filters, setFilters] = useFilters();
  const { data, error, loading, retry } = useDashboard(filters);
  const worse = useMemo(() => new Set(data?.alerts.alerts.map((alert) => alert.service)), [data]);
  // Name the service the figures belong to. After a failed load that is the last one shown, not the one asked for.
  const shown = data ? data.overview.service : filters.service;
  const selectService = (service: string | null) => setFilters({ service });

  return (
    <div className="layout" id="top">
      <Sidebar services={data?.overview.data.services ?? []} worse={worse} selected={filters.service} onSelect={selectService} />

      <div className="page">
        <header className="topbar">
          <div className="title">
            <h1>{shown ?? "All services"}</h1>
            {data && shown && <Status worse={worse.has(shown)} />}
            <p>{data ? describeDates(data.overview) : error ? "No figures to show" : "Loading the latest figures"}</p>
          </div>
          {data && <RangeFilter period={data.overview.period} bounds={data.overview.data} onChange={setFilters} />}
          <ThemeToggle />
        </header>

        <main>
          {error && (
            <div className="problem" role="alert">
              <p>
                <b>The figures could not be loaded.</b> {error}
              </p>
              <button type="button" className="button" onClick={retry}>Try again</button>
              <button type="button" className="button" onClick={() => setFilters({ service: null, from: null, to: null })}>Clear filters</button>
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
              <Figures overview={data.overview} worseRatio={data.alerts.worseRatio} />
              <div className={data.overview.service ? "detail" : "detail is-split"}>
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
                <div className="tables">
                  {data.overview.service ? (
                    <DailyTable
                      service={data.overview.service}
                      rows={data.daily.filter((row) => row.date >= data.overview.period.from)}
                    />
                  ) : (
                    <ServiceTable overview={data.overview} daily={data.daily} worse={worse} worseRatio={data.alerts.worseRatio} onSelect={selectService} />
                  )}
                  <DataNotes issues={data.issues} />
                </div>
              </div>
            </div>
          )}
        </main>
        {data && <Footer data={data.overview.data} worseRatio={data.alerts.worseRatio} issueCount={data.issues.length} />}
      </div>
    </div>
  );
}
