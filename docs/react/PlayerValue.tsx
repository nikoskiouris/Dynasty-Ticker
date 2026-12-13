import { playerValueTrend, valueSparkPoints, valueTrendLabel } from "../modules/value-scale.js";

export interface ValueUpdate {
  label: string;
  absolute?: string;
  stale?: boolean;
  iso?: string;
}

export function ValuesFreshness({ status, align }: { status?: ValueUpdate | null; align?: "end" }) {
  if (!status?.label) return null;
  return (
    <p
      className={`values-updated${align === "end" ? " is-end" : ""}`}
      data-values-updated=""
      title={status.absolute || undefined}
    >
      {status.label}
    </p>
  );
}

type Trend = ReturnType<typeof playerValueTrend>;

export function ValueTrend({
  trend,
  spark = false,
  showWindow = false,
}: {
  trend: Trend;
  spark?: boolean;
  showWindow?: boolean;
}) {
  if (!trend) return null;
  const { title, visual, spoken } = valueTrendLabel(trend, showWindow);
  const points = spark && valueSparkPoints(trend.series);
  return (
    <span className={`value-trend ${trend.direction}`} title={title}>
      {points && (
        <svg className="value-spark" viewBox="0 0 48 16" width="48" height="16" aria-hidden="true">
          <polyline points={points} />
        </svg>
      )}
      <span aria-hidden="true">{visual}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
