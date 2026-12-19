import { useEffect, useState } from "react";
import type { Period } from "../api.ts";
import { addDays, day, daysInclusive } from "../format.ts";

interface Props {
  period: Period;
  bounds: Period;
  onChange: (period: Period) => void;
}

const PRESETS = [7, 14, 30];

export function RangeFilter({ period, bounds, onChange }: Props) {
  const [draft, setDraft] = useState(period);
  useEffect(() => setDraft(period), [period.from, period.to]);

  const length = daysInclusive(period.from, period.to);
  const endsLatest = period.to === bounds.to;

  function choose(next: Period) {
    setDraft(next);
    onChange(next);
  }

  function edit(change: Partial<Period>) {
    const next = { ...draft, ...change };
    setDraft(next);
    // Date inputs pass through half-typed values, so apply only a complete, valid range.
    if (next.from >= bounds.from && next.to <= bounds.to && next.from <= next.to) onChange(next);
  }

  let problem: string | null = null;
  if (draft.from && draft.to) {
    if (draft.from < bounds.from || draft.to > bounds.to) {
      problem = `The data covers ${day(bounds.from)} to ${day(bounds.to)}. Choose dates inside that.`;
    } else if (draft.from > draft.to) {
      problem = "The start date is after the end date.";
    }
  }

  return (
    <div className="range" role="group" aria-label="Dates">
      <div className="presets">
        {PRESETS.filter((days) => days <= daysInclusive(bounds.from, bounds.to)).map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={endsLatest && length === days}
            onClick={() => choose({ from: addDays(bounds.to, 1 - days), to: bounds.to })}
          >
            {days} days
          </button>
        ))}
      </div>
      <div className="dates">
        <input type="date" aria-label="From" value={draft.from} min={bounds.from} max={bounds.to} onChange={(event) => edit({ from: event.target.value })} />
        <span aria-hidden="true">to</span>
        <input type="date" aria-label="To" value={draft.to} min={bounds.from} max={bounds.to} onChange={(event) => edit({ to: event.target.value })} />
      </div>
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  );
}
