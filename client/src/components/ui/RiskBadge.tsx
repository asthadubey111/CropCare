import { RISK_LEVEL_META } from '@cropcare/shared';
import type { RiskLevel } from '@cropcare/shared';

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  className?: string;
}

export function RiskBadge({ level, score, className = '' }: RiskBadgeProps) {
  return (
    <span className={`risk-badge risk-${level} ${className}`.trim()}>
      <span className="risk-dot" aria-hidden="true" />
      <span>{RISK_LEVEL_META[level].label}</span>
      {score !== undefined && <strong className="risk-score">{score}</strong>}
    </span>
  );
}
