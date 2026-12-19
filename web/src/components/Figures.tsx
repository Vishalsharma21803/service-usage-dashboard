import type { Alerts, Overview } from "../api.ts";
import { count, day, money, percent, range, share, trend } from "../format.ts";

/** The three numbers, each with the sentence that makes it useful. */
export function Figures({ overview, alerts }: { overview: Overview; alerts: Alerts }) {
  const { total, previous, service } = overview;
  const { now, before, change } = total;
  const against = previous ? `compared with ${range(previous.from, previous.to)}` : "";
  const noComparison = previous ? "Totals are compared only over whole weeks." : "There is not enough earlier data to compare with.";

  const worst = [...overview.services].sort((a, b) => b.now.errors - a.now.errors)[0];
  const alert = alerts.alerts.find((item) => item.service === service);

  return (
    <section className="figures" aria-label="Key numbers">
      <div>
        <h2>{service ? "Status now" : "Getting worse now"}</h2>
        {service ? (
          <>
            <p className="figure">{alert ? "Getting worse" : "Steady"}</p>
            <p>
              {!alert
                ? "The last 7 days are in line with the 7 before."
                : alert.since
                  ? `Above its normal level every day since ${day(alert.since)}.`
                  : "The last 7 days are clearly worse than the 7 before."}
            </p>
          </>
        ) : (
          <>
            <p className="figure">
              {alerts.alerts.length} <span>of {alerts.serviceCount}</span>
            </p>
            <p>
              {alerts.alerts.length > 0 ? `${alerts.alerts.map((item) => item.service).join(", ")}. The rest are steady.` : "All steady."}
            </p>
          </>
        )}
      </div>

      <div>
        <h2>Failed requests</h2>
        <p className="figure">{count(now.errors)}</p>
        <p>
          {change.errors !== null ? `${sentence(trend(change.errors))} ${against}. ` : `${noComparison} `}
          {percent(now.errorRate)} of requests failed
          {before ? `, was ${percent(before.errorRate)}` : ""}.
          {!service && worst && now.errors > 0 && ` ${share(worst.now.errors / now.errors)} came from ${worst.service}.`}
        </p>
      </div>

      <div>
        <h2>Cost</h2>
        <p className="figure">{money(now.cost)}</p>
        <p>
          {change.cost !== null
            ? `${sentence(trend(change.cost))} ${against}.`
            : now.costMissing + (before?.costMissing ?? 0) > 0
              ? costGap(now.costMissing, before?.costMissing ?? 0)
              : noComparison}
        </p>
      </div>
    </section>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function costGap(now: number, before: number): string {
  if (now > 0) return `Leaves out ${now} unusable daily cost ${now === 1 ? "reading" : "readings"}.`;
  return `Not compared: ${before} daily cost ${before === 1 ? "reading" : "readings"} in the earlier period ${before === 1 ? "is" : "are"} unusable.`;
}
