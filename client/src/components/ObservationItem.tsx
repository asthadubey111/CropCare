import { Link } from 'react-router-dom';
import { cropDefinition, stageLabel } from '@cropcare/shared';
import type { Observation } from '@cropcare/shared';
import { formatRelative } from '../lib/format';
import { RiskBadge } from './ui/RiskBadge';
import { ChevronRightIcon } from './ui/Icons';

interface ObservationItemProps {
  observation: Observation;
  showCrop?: boolean;
}

export function ObservationItem({ observation, showCrop = false }: ObservationItemProps) {
  const definition = cropDefinition(observation.cropType);
  const stage = stageLabel(observation.cropType, observation.growthStage);
  const symptomCount = observation.symptoms.length;

  return (
    <Link to={`/observations/${observation.id}`} className="obs-item">
      <div className="obs-leading">
        {showCrop ? (
          <span className="obs-emoji" aria-hidden="true">
            {definition.emoji}
          </span>
        ) : (
          <span
            className={`obs-dot level-${observation.assessment.level}`}
            aria-hidden="true"
          />
        )}
      </div>

      <div className="obs-body">
        <div className="obs-topline">
          <span className="obs-title">
            {showCrop ? `${definition.label} · ` : ''}
            {observation.assessment.headline}
          </span>
          <RiskBadge level={observation.assessment.level} score={observation.assessment.score} />
        </div>
        <p className="obs-meta muted small">
          {formatRelative(observation.observedAt)} · {stage} ·{' '}
          {symptomCount === 1 ? '1 symptom' : `${symptomCount} symptoms`}
        </p>
      </div>

      <span className="obs-chevron" aria-hidden="true">
        <ChevronRightIcon size={18} />
      </span>
    </Link>
  );
}
