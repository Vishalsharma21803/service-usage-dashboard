import type { Overview } from "../api.ts";
import { dayLong } from "../format.ts";

interface Props {
  data: Overview["data"];
  worseRatio: number;
  issueCount: number;
}

function openFixes() {
  document.querySelector<HTMLDetailsElement>("#data-fixes")?.setAttribute("open", "");
}

export function Footer({ data, worseRatio, issueCount }: Props) {
  return (
    <footer className="footer">
      <div>
        <h2>How “getting worse” is decided</h2>
        <p>
          The error rate or typical p95 over the latest 7 days is at least {worseRatio} times the 7 days before. Typical p95 is the
          middle value of the daily readings.
        </p>
      </div>
      <div>
        <h2>What the data covers</h2>
        <p>
          {data.services.length} services, {dayLong(data.from)} to {dayLong(data.to)}.
        </p>
        {issueCount > 0 && (
          <p>
            <a href="#data-fixes" onClick={openFixes}>See the {issueCount} fixes made to it</a>
          </p>
        )}
      </div>
      <p className="footer-end">
        <span>Morning check</span>
        <a href="#top">Back to top</a>
      </p>
    </footer>
  );
}
