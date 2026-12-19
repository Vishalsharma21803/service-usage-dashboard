interface Props {
  values: (number | null)[];
  highest: number;
  worse: boolean;
}

const WIDTH = 96;
const HEIGHT = 28;
const EDGE = 2;

/** A small line for spotting direction. The exact numbers sit in the columns beside it. */
export function Sparkline({ values, highest, worse }: Props) {
  const step = (WIDTH - EDGE * 2) / Math.max(1, values.length - 1);
  const points = values.flatMap((value, index) =>
    value === null ? [] : `${(EDGE + index * step).toFixed(1)},${(HEIGHT - EDGE - (value / (highest || 1)) * (HEIGHT - EDGE * 2)).toFixed(1)}`,
  );
  if (points.length < 2) return null;
  return (
    <svg className={worse ? "sparkline is-worse" : "sparkline"} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} aria-hidden="true">
      <polyline points={points.join(" ")} />
    </svg>
  );
}
