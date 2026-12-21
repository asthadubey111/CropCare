import { Link } from 'react-router-dom';
import { cropDefinition } from '@cropcare/shared';
import type { CropSummary } from '@cropcare/shared';
import { formatArea, formatRelative } from '../lib/format';
import { RiskBadge } from './ui/RiskBadge';
import { Sparkline } from './ui/Sparkline';
import { TrendChip } from './ui/TrendChip';

export function CropCard({ summary }: { summary: CropSummary }) {
  const { crop, farmName, observationCount, latest, trend } = summary;
  const definition = cropDefinition(crop.cropType);

  return (
    <Link to={`/crops/${crop.id}`} className="crop-card">
      <div className="crop-card-head">
        <span className="crop-emoji" aria-hidden="true">
          {definition.emoji}
        </span>
        <div className="crop-card-title">
          <h3>
            {definition.label}
            {crop.variety && <span className="crop-variety"> · {crop.variety}</span>}
          </h3>
          <p className="muted small">
            {farmName} · {formatArea(crop.areaHectares)}
            {crop.status !== 'active' && (
              <span className={`status-chip status-${crop.status}`}>{crop.status}</span>
            )}
          </p>
        </div>
        {latest ? (
          <RiskBadge level={latest.level} score={latest.score} />
        ) : (
          <span className="chip chip-muted">No observations</span>
        )}
      </div>

      <div className="crop-card-foot">
        {latest ? (
          <>
            <Sparkline series={trend.series} />
            <div className="crop-card-meta">
              <TrendChip direction={trend.direction} delta={trend.delta} />
              <span className="muted small">
                {observationCount === 1
                  ? '1 observation'
                  : `${observationCount} observations`}{' '}
                · {formatRelative(latest.observedAt)}
              </span>
            </div>
          </>
        ) : (
          <p className="muted small crop-card-prompt">
            Record the first observation to start a risk history.
          </p>
        )}
      </div>
    </Link>
  );
}
