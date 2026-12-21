import type { IndicatorKind, RiskIndicator } from '@cropcare/shared';

const KIND_LABELS: Record<IndicatorKind, string> = {
  symptom: 'Symptom',
  combination: 'Combination',
  context: 'Field condition',
  trend: 'History',
};

interface IndicatorListProps {
  indicators: RiskIndicator[];
  compact?: boolean;
}

export function IndicatorList({ indicators, compact = false }: IndicatorListProps) {
  if (indicators.length === 0) {
    return (
      <p className="muted">
        No warning patterns matched. A low score is not proof the crop is healthy, so keep
        recording observations.
      </p>
    );
  }

  const highest = Math.max(...indicators.map((indicator) => indicator.contribution), 1);

  return (
    <ul className={`indicator-list${compact ? ' indicator-list-compact' : ''}`}>
      {indicators.map((indicator) => (
        <li className="indicator" key={indicator.ruleId}>
          <div className="indicator-head">
            <span className="indicator-label">{indicator.label}</span>
            <span className="indicator-points">+{indicator.contribution} pts</span>
          </div>
          <div
            className="indicator-bar"
            role="img"
            aria-label={`${indicator.contribution} risk points`}
          >
            <span
              className="indicator-fill"
              style={{
                width: `${Math.max(3, (indicator.contribution / highest) * 100)}%`,
              }}
            />
          </div>
          <div className="indicator-meta">
            <span className={`kind-chip kind-${indicator.kind}`}>
              {KIND_LABELS[indicator.kind]}
            </span>
            <span>{indicator.evidence}</span>
          </div>
          {!compact && <p className="indicator-explanation">{indicator.explanation}</p>}
        </li>
      ))}
    </ul>
  );
}
