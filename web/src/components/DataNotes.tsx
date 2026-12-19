import type { DataIssue } from "../api.ts";
import { day } from "../format.ts";

export function DataNotes({ issues }: { issues: DataIssue[] }) {
  if (issues.length === 0) return null;
  const guesses = issues.filter((issue) => issue.inferred).length;

  return (
    <details className="panel notes" id="data-fixes">
      <summary>
        {issues.length} problems found in the source data
        {guesses > 0 && <span>, {guesses} fixed on our best reading</span>}
      </summary>
      <ul>
        {issues.map((issue) => (
          <li key={`${issue.date}-${issue.service}-${issue.kind}`}>
            <p className="when">
              {day(issue.date)} <span>{issue.service}</span>
            </p>
            <div>
              <p>
                {issue.found} <b>{issue.action}</b>
                {issue.inferred && <em> Best reading, worth confirming.</em>}
              </p>
              <p className="why">{issue.reason}</p>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
