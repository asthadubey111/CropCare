import { RISK_LEVEL_META } from '@cropcare/shared';
import type { RiskLevel } from '@cropcare/shared';

interface ScoreDialProps {
  score: number;
  level: RiskLevel;
  size?: number;
  label?: string;
}

export function ScoreDial({ score, level, size = 168, label = 'Risk score' }: ScoreDialProps) {
  const stroke = Math.max(8, Math.round(size * 0.065));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div
      className={`score-dial level-${level}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${RISK_LEVEL_META[level].label}: ${score} out of 100`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="dial-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          className="dial-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="score-dial-center">
        <span className="score-value">{score}</span>
        <span className="score-scale">/ 100</span>
        <span className="score-caption">{label}</span>
      </div>
    </div>
  );
}
