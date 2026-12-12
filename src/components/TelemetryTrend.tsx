import { NGUONG } from "../lib/severity";
import type { ReactNode } from "react";
import type { TelemetryRow } from "../api/types";
import { formatNumber } from "../lib/format";
import {
  DropletIcon,
  FlameIcon,
  GasIcon,
  SmokeIcon,
} from "./icons";

type MetricKey = "nhiet_do" | "khoi" | "gas" | "nuoc";

interface Metric {
  key: MetricKey;
  label: string;
  unit: string;
  icon: ReactNode;
  threshold?: number;
}

const METRICS: Metric[] = [
  {
    key: "nhiet_do",
    label: "Nhiệt độ",
    unit: "°C",
    icon: <FlameIcon size={16} />,
    threshold: NGUONG.nhiet_do.canhBao,
  },
  {
    key: "khoi",
    label: "Khói",
    unit: "ppm",
    icon: <SmokeIcon size={16} />,
    threshold: NGUONG.khoi.canhBao,
  },
  {
    key: "gas",
    label: "Gas",
    unit: "%LEL",
    icon: <GasIcon size={16} />,
    threshold: NGUONG.gas.canhBao,
  },
  {
    key: "nuoc",
    label: "Mức nước",
    unit: "cm",
    icon: <DropletIcon size={16} />,
    threshold: NGUONG.nuoc.canhBao,
  },
];

const WIDTH = 220;
const HEIGHT = 58;
const PAD_X = 5;
const PAD_Y = 7;

function metricValues(rows: TelemetryRow[], key: MetricKey): number[] {
  return rows
    .map((row) => row[key])
    .filter((value): value is number => value != null && Number.isFinite(value));
}

function chartDomain(values: number[], threshold?: number) {
  const candidates = threshold == null ? values : [...values, threshold];
  const min = Math.min(...candidates);
  const max = Math.max(...candidates);
  const padding = Math.max((max - min) * 0.16, 0.8);
  return { min: min - padding, max: max + padding };
}

function yFor(value: number, min: number, max: number): number {
  const usable = HEIGHT - PAD_Y * 2;
  return PAD_Y + (1 - (value - min) / (max - min)) * usable;
}

function xFor(index: number, count: number): number {
  if (count <= 1) return WIDTH / 2;
  const usable = WIDTH - PAD_X * 2;
  return PAD_X + (index / (count - 1)) * usable;
}

function Sparkline({
  values,
  threshold,
  label,
}: {
  values: number[];
  threshold?: number;
  label: string;
}) {
  if (values.length === 0) {
    return <div className="sparkline sparkline--empty">Chưa có số đo</div>;
  }

  const { min, max } = chartDomain(values, threshold);
  const points = values.map((value, index) => ({
    x: xFor(index, values.length),
    y: yFor(value, min, max),
  }));
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${path} L ${points[points.length - 1].x.toFixed(2)} ${HEIGHT - PAD_Y} L ${points[0].x.toFixed(2)} ${HEIGHT - PAD_Y} Z`
      : "";
  const thresholdY = threshold == null ? null : yFor(threshold, min, max);
  const latestPoint = points[points.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${label}, ${values.length} số đo, giá trị mới nhất ${formatNumber(values[values.length - 1])}`}
    >
      {thresholdY == null ? null : (
        <line
          className="sparkline__threshold"
          x1={PAD_X}
          x2={WIDTH - PAD_X}
          y1={thresholdY}
          y2={thresholdY}
        />
      )}
      {areaPath ? <path className="sparkline__area" d={areaPath} /> : null}
      {points.length > 1 ? <path className="sparkline__line" d={path} /> : null}
      <circle
        className="sparkline__dot"
        cx={latestPoint.x}
        cy={latestPoint.y}
        r="3.2"
      />
    </svg>
  );
}

export function TelemetryTrend({
  rows,
  samples = 24,
}: {
  rows: TelemetryRow[];
  samples?: number;
}) {
  const chronological = rows.slice(0, samples).reverse();

  return (
    <div className="trend-grid">
      {METRICS.map((metric) => {
        const values = metricValues(chronological, metric.key);
        const latest = values[values.length - 1];
        const low = values.length ? Math.min(...values) : null;
        const high = values.length ? Math.max(...values) : null;

        return (
          <article className="trend-card" key={metric.key}>
            <div className="trend-card__head">
              <span className="trend-card__icon">{metric.icon}</span>
              <span className="trend-card__label">{metric.label}</span>
              <strong className="trend-card__latest">
                {formatNumber(latest)} <small>{metric.unit}</small>
              </strong>
            </div>
            <Sparkline
              values={values}
              threshold={metric.threshold}
              label={metric.label}
            />
            <div className="trend-card__foot">
              <span>Thấp {formatNumber(low)}</span>
              <span>Cao {formatNumber(high)}</span>
              {metric.threshold == null ? null : (
                <span className="trend-card__limit">
                  Ngưỡng cảnh báo: ≥ {metric.threshold} {metric.unit}
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
