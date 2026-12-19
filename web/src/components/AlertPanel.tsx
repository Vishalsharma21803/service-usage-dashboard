import type { Alert, Alerts } from "../api.ts";
import { day, ms, percent, share, trend } from "../format.ts";
import { StatusMark } from "./Status.tsx";

interface Props {
  alerts: Alerts;
  selected: string | null;
  onSelect: (service: string) => void;
}

/** Traffic or cost moving by less than this is not worth blaming. */
const FLAT = 0.1;

function context(alert: Alert): string {
  const { requestsChange: traffic, costChange: cost } = alert;
  if (traffic === null) return "";
  if (traffic >= FLAT) return `Traffic is ${trend(traffic)} over the same week, so load may be part of it.`;
  const costNote = cost !== null && Math.abs(cost) < FLAT ? " Cost has not moved either." : "";
  return `Traffic is ${trend(traffic)}, so extra load does not explain it.${costNote}`;
}

/** Always about the latest 7 days and every service, so no filter can hide a problem. */
export function AlertPanel({ alerts, selected, onSelect }: Props) {
  if (alerts.alerts.length === 0) {
    return (
      <section className="alert is-clear">
        <div className="alert-text">
          <h2>
            <StatusMark worse={false} />
            Nothing is getting worse
          </h2>
          <p>Errors and latency on all {alerts.serviceCount} services are in line with the week before.</p>
        </div>
      </section>
    );
  }

  return alerts.alerts.map((alert) => (
    <section className="alert" key={alert.service}>
      <div className="alert-text">
        <h2>
          <StatusMark worse />
          <span>
            {alert.service} {alert.since ? `has been getting worse since ${day(alert.since)}` : "is getting worse"}
          </span>
        </h2>
        <p>
          It caused {share(alert.shareOfErrors)} of all failed requests in the last 7 days. {context(alert)}
        </p>
      </div>
      <dl>
        <div>
          <dt>Error rate</dt>
          <dd>
            <span>{percent(alert.before.errorRate)} to</span> {percent(alert.now.errorRate)}
          </dd>
        </div>
        <div>
          <dt>Typical p95 latency</dt>
          <dd>
            <span>{ms(alert.before.p95)} to</span> {ms(alert.now.p95)}
          </dd>
        </div>
      </dl>
      {selected !== alert.service && (
        <button type="button" className="primary" onClick={() => onSelect(alert.service)}>
          Look at {alert.service}
        </button>
      )}
    </section>
  ));
}
