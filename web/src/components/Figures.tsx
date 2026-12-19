import type { Overview } from "../api.ts";
import { compact, count, money, percent, share, trend } from "../format.ts";

interface Props {
  overview: Overview;
  worseRatio: number;
}

/** The three numbers, each with the sentence that makes it useful. */
export function Figures({ overview, worseRatio }: Props) {
  const { total, previous, service } = overview;
  const { now, before, change } = total;
  const noComparison = previous ? "Totals are compared only over whole weeks." : "There is not enough earlier data to compare with.";
  const worst = [...overview.services].sort((a, b) => b.now.errors - a.now.errors)[0];
  const costGaps = now.costMissing + (before?.costMissing ?? 0);

  return (
    <section className="panel figures" aria-label="Key numbers">
      <div>
        <h2>Failed requests</h2>
        <p className="figure">
          {count(now.errors)} <Change value={change.errors} bad={change.errors !== null && change.errors >= worseRatio - 1} />
        </p>
        <p>
          {percent(now.errorRate)} of requests failed{before ? `, was ${percent(before.errorRate)}` : ""}.
          {!service && worst && now.errors > 0 && ` ${share(worst.now.errors / now.errors)} came from ${worst.service}.`}
        </p>
      </div>

      <div>
        <h2>Requests</h2>
        <p className="figure">
          {compact(now.requests)} <Change value={change.requests} />
        </p>
        <p>{change.requests === null ? noComparison : trafficNote(change.requests)}</p>
      </div>

      <div>
        <h2>Cost</h2>
        <p className="figure">
          {money(now.cost)} <Change value={change.cost} />
        </p>
        <p>
          {change.cost !== null && before
            ? `Was ${money(before.cost)}.`
            : costGaps > 0
              ? costGap(now.costMissing, before?.costMissing ?? 0)
              : noComparison}
        </p>
      </div>
    </section>
  );
}

function Change({ value, bad = false }: { value: number | null; bad?: boolean }) {
  if (value === null) return null;
  return <span className={bad ? "change is-worse" : "change"}>{trend(value)}</span>;
}

function trafficNote(change: number): string {
  if (Math.abs(change) < 0.1) return "Load is about the same as before.";
  return change > 0 ? "Load is higher than before." : "Load is lower than before.";
}

function costGap(now: number, before: number): string {
  if (now > 0) return `Leaves out ${now} unusable daily cost ${now === 1 ? "reading" : "readings"}.`;
  return `Not compared: ${before} daily cost ${before === 1 ? "reading" : "readings"} in the earlier period ${before === 1 ? "is" : "are"} unusable.`;
}
