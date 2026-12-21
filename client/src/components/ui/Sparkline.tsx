import { useId } from 'react';
import type { TrendPoint } from '@cropcare/shared';

interface SparklineProps {
  series: TrendPoint[];
  width?: number;
  height?: number;
  className?: string;
}

export function Sparkline({
  series,
  width = 128,
  height = 40,
  className = '',
}: SparklineProps) {
  const gradientId = useId();

  if (series.length === 0) {
    return <span className="sparkline-empty">No observations</span>;
  }

  const padding = 5;
  const scores = series.map((point) => point.score);
  const lowest = Math.min(...scores);
  const highest = Math.max(...scores);
  const spread = Math.max(10, highest - lowest);
  const minScore = Math.max(0, lowest - spread * 0.25);
  const maxScore = Math.min(100, highest + spread * 0.25);
  const range = Math.max(1, maxScore - minScore);

  const xFor = (index: number): number => {
    if (series.length === 1) return width / 2;
    return padding + (index / (series.length - 1)) * (width - padding * 2);
  };
  const yFor = (score: number): number =>
    height - padding - ((score - minScore) / range) * (height - padding * 2);

  const points = series.map((point, index) => [xFor(index), yFor(point.score)] as const);
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`;
  const latest = series[series.length - 1];
  const lastPoint = points[points.length - 1];

  return (
    <svg
      className={`sparkline spark-${latest.level} ${className}`.trim()}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Trend across ${series.length} observations, latest score ${latest.score} (${latest.level} risk)`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {series.length > 1 && <polygon points={area} fill={`url(#${gradientId})`} />}
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {lastPoint && (
        <circle
          cx={lastPoint[0]}
          cy={lastPoint[1]}
          r={3.2}
          fill="var(--surface)"
          stroke="currentColor"
          strokeWidth={2}
        />
      )}
    </svg>
  );
}
