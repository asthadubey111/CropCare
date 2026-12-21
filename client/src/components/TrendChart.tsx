import { useId } from 'react';
import type { RiskLevel, TrendPoint } from '@cropcare/shared';
import { formatDate, formatShortDate } from '../lib/format';

const WIDTH = 640;
const HEIGHT = 260;
const MARGIN = { top: 18, right: 18, bottom: 34, left: 38 };
const LEVELS: RiskLevel[] = ['low', 'moderate', 'high', 'critical'];

export function TrendChart({ series }: { series: TrendPoint[] }) {
  const gradientId = useId();
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

  if (series.length === 0) {
    return (
      <div className="trend-chart-empty">
        <p>No trend yet — record an observation to plot the first point.</p>
      </div>
    );
  }

  const xFor = (index: number): number =>
    series.length === 1
      ? MARGIN.left + plotWidth / 2
      : MARGIN.left + (index / (series.length - 1)) * plotWidth;
  const yFor = (score: number): number => MARGIN.top + (1 - score / 100) * plotHeight;

  const points = series.map((point, index) => ({
    ...point,
    x: xFor(index),
    y: yFor(point.score),
  }));
  const line = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const baseline = MARGIN.top + plotHeight;
  const area =
    `M ${points[0].x.toFixed(1)} ${baseline} ` +
    points.map((point) => `L ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ') +
    ` L ${points[points.length - 1].x.toFixed(1)} ${baseline} Z`;

  const labelIndexes = [...new Set(
    series.length <= 2
      ? series.map((_, index) => index)
      : [0, Math.floor((series.length - 1) / 2), series.length - 1],
  )];

  return (
    <figure className="trend-figure">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="trend-chart"
        role="img"
        aria-label={`Risk score trend with ${series.length} observations, from ${formatDate(
          series[0].observedAt,
        )} to ${formatDate(series[series.length - 1].observedAt)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--green-600)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--green-600)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((value) => {
          const y = yFor(value);
          return (
            <g key={value}>
              <line
                x1={MARGIN.left}
                x2={WIDTH - MARGIN.right}
                y1={y}
                y2={y}
                className={`trend-gridline${value === 50 ? ' trend-gridline-strong' : ''}`}
              />
              <text x={MARGIN.left - 9} y={y + 4} className="trend-axis-label" textAnchor="end">
                {value}
              </text>
            </g>
          );
        })}

        <path d={area} fill={`url(#${gradientId})`} />
        <polyline points={line} className="trend-line" fill="none" />

        {points.map((point, index) => (
          <g key={`${point.observedAt}-${index}`}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4.6}
              className={`trend-point level-${point.level}`}
            >
              <title>
                {formatDate(point.observedAt)}: score {point.score} ({point.level} risk)
              </title>
            </circle>
          </g>
        ))}

        {labelIndexes.map((index) => {
          const point = points[index];
          const anchor =
            labelIndexes.length === 1
              ? 'middle'
              : index === 0
                ? 'start'
                : index === series.length - 1
                  ? 'end'
                  : 'middle';
          return (
            <text
              key={`label-${index}`}
              x={point.x}
              y={HEIGHT - 10}
              className="trend-axis-label"
              textAnchor={anchor}
            >
              {formatShortDate(point.observedAt)}
            </text>
          );
        })}
      </svg>

      <figcaption className="trend-legend">
        {LEVELS.map((level) => (
          <span key={level} className={`legend-item level-${level}`}>
            <span className="legend-dot" aria-hidden="true" />
            {level}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
