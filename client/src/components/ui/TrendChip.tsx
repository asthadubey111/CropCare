import type { TrendDirection } from '@cropcare/shared';

const LABELS: Record<TrendDirection, { label: string; glyph: string }> = {
  improving: { label: 'Improving', glyph: '↓' },
  stable: { label: 'Stable', glyph: '→' },
  worsening: { label: 'Worsening', glyph: '↑' },
  insufficient_data: { label: 'Needs history', glyph: '·' },
};

interface TrendChipProps {
  direction: TrendDirection;
  delta?: number | null;
}

export function TrendChip({ direction, delta }: TrendChipProps) {
  const meta = LABELS[direction];
  const deltaText = delta !== null && delta !== undefined && direction !== 'insufficient_data'
    ? ` ${delta > 0 ? '+' : ''}${delta}`
    : '';

  return (
    <span className={`trend-chip trend-${direction}`}>
      <span aria-hidden="true">{meta.glyph}</span>
      <span>
        {meta.label}
        {deltaText}
      </span>
    </span>
  );
}
