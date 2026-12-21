import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CONFIDENCE_META,
  cropDefinition,
  stageLabel,
} from '@cropcare/shared';
import type { CropStatus } from '@cropcare/shared';
import { api, errorMessage } from '../api/client';
import { useResource } from '../hooks/useResource';
import { GuidanceList } from '../components/GuidanceList';
import { IndicatorList } from '../components/IndicatorList';
import { ObservationItem } from '../components/ObservationItem';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import { ScoreDial } from '../components/ui/ScoreDial';
import { TrendSummaryCard } from '../components/TrendSummaryCard';
import {
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  SuccessNote,
} from '../components/ui/StateViews';
import {
  CalendarIcon,
  ChartIcon,
  LeafIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
} from '../components/ui/Icons';
import {
  daysSince,
  formatArea,
  formatDate,
  formatDateTime,
} from '../lib/format';

const STATUS_LABELS: Record<CropStatus, string> = {
  active: 'Growing',
  harvested: 'Harvested',
  archived: 'Archived',
};

export function CropDetailPage() {
  const { cropId } = useParams<{ cropId: string }>();
  const navigate = useNavigate();
  const detail = useResource(() => api.crops.get(cropId ?? ''), [cropId]);

  const [notice, setNotice] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (detail.loading) return <LoadingState label="Loading crop record…" />;
  if (detail.error || !detail.data) {
    return (
      <ErrorState message={detail.error ?? 'Crop not found.'} onRetry={detail.reload} />
    );
  }

  const { crop, farm, observations, trend } = detail.data;
  const definition = cropDefinition(crop.cropType);
  const latest = observations[0] ?? null;
  const topIndicators = latest?.assessment.indicators.slice(0, 4) ?? [];
  const hiddenIndicators = latest ? latest.assessment.indicators.length - topIndicators.length : 0;

  async function changeStatus(status: CropStatus) {
    setStatusError(null);
    setStatusSaving(true);
    try {
      await api.crops.update(crop.id, { status });
      setNotice(`Crop marked as ${STATUS_LABELS[status].toLowerCase()}.`);
      detail.reload();
    } catch (error) {
      setStatusError(errorMessage(error));
    } finally {
      setStatusSaving(false);
    }
  }

  async function removeCrop() {
    const confirmed = window.confirm(
      `Delete this ${definition.label.toLowerCase()} crop?\n\nThis removes ${
        observations.length
      } ${observations.length === 1 ? 'observation' : 'observations'} and any stored photos. This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleteError(null);
    setDeleting(true);
    try {
      await api.crops.remove(crop.id);
      navigate(`/farms/${crop.farmId}`, { replace: true });
    } catch (error) {
      setDeleteError(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${definition.emoji} ${definition.label} crop`}
        title={crop.variety ? `${definition.label} · ${crop.variety}` : definition.label}
        description={`${farm.name} · ${formatArea(crop.areaHectares)} · planted ${formatDate(
          crop.plantingDate,
        )}`}
        backTo={`/farms/${crop.farmId}`}
        backLabel={farm.name}
        actions={
          <>
            <Link to={`/crops/${crop.id}/observations/new`} className="btn btn-primary">
              <PlusIcon size={17} />
              Record observation
            </Link>
            <Link to={`/crops/${crop.id}/trends`} className="btn btn-secondary">
              <ChartIcon size={17} />
              Trend report
            </Link>
          </>
        }
      />

      {notice && <SuccessNote>{notice}</SuccessNote>}

      <section className="card crop-overview">
        <div className="crop-overview-meta">
          <span>
            <LeafIcon size={15} />
            {crop.variety || 'Variety not recorded'}
          </span>
          <span>
            <CalendarIcon size={15} />
            {daysSince(crop.plantingDate)} days since planting
          </span>
          <span>
            <MapPinIcon size={15} />
            {farm.name}
          </span>
        </div>

        <div className="status-control">
          <label htmlFor="crop-status" className="field-label">
            Crop status
          </label>
          <select
            id="crop-status"
            className="select select-compact"
            value={crop.status}
            disabled={statusSaving}
            onChange={(event) => void changeStatus(event.target.value as CropStatus)}
          >
            {(Object.keys(STATUS_LABELS) as CropStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          {statusSaving && <span className="muted small">Saving…</span>}
        </div>
        {statusError && <InlineError message={statusError} />}
      </section>

      {latest ? (
        <>
          <div className="detail-columns">
            <section className={`card assessment-card level-${latest.assessment.level}`}>
              <div className="assessment-top">
                <ScoreDial
                  score={latest.assessment.score}
                  level={latest.assessment.level}
                  size={156}
                />
                <div className="assessment-copy">
                  <div className="assessment-badges">
                    <RiskBadge
                      level={latest.assessment.level}
                      score={latest.assessment.score}
                    />
                    <span className={`confidence-chip confidence-${latest.assessment.confidence}`}>
                      {CONFIDENCE_META[latest.assessment.confidence].label}
                    </span>
                  </div>
                  <h2>{latest.assessment.headline}</h2>
                  <p>{latest.assessment.summary}</p>
                  <div className="chip-row">
                    <span className="chip">
                      {stageLabel(crop.cropType, latest.growthStage)}
                    </span>
                    <span className="chip">{formatDateTime(latest.observedAt)}</span>
                  </div>
                  <Link
                    to={`/observations/${latest.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    See the full explanation
                  </Link>
                </div>
              </div>

              <div className="assessment-body">
                <div className="subsection">
                  <div className="subsection-head">
                    <h3>What added risk</h3>
                    <span className="muted small">points out of 100</span>
                  </div>
                  <IndicatorList indicators={topIndicators} compact />
                  {hiddenIndicators > 0 && (
                    <p className="muted small">
                      + {hiddenIndicators} more contributing{' '}
                      {hiddenIndicators === 1 ? 'indicator' : 'indicators'} in the full
                      explanation.
                    </p>
                  )}
                </div>

                {latest.assessment.dataGaps.length > 0 && (
                  <div className="data-gaps">
                    <h3>What was missing</h3>
                    <ul>
                      {latest.assessment.dataGaps.map((gap) => (
                        <li key={gap}>{gap}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="rule-foot">
                  Rule set {latest.assessment.ruleSetId} v{latest.assessment.ruleSetVersion} ·
                  evaluated {formatDateTime(latest.assessment.evaluatedAt)}
                </p>
              </div>
            </section>

            <aside className="card card-pad guidance-card">
              <p className="eyebrow">Suggested next steps</p>
              <h2>Cautious actions</h2>
              <p className="muted small">
                These are general, low-regret steps based on the recorded pattern — not a
                treatment plan.
              </p>
              <GuidanceList guidance={latest.assessment.guidance} limit={5} />
              <Link to={`/observations/${latest.id}`} className="text-link">
                All guidance and evidence
              </Link>
            </aside>
          </div>

          <TrendSummaryCard trend={trend} cropId={crop.id} />
        </>
      ) : (
        <EmptyState
          title="No observations for this crop yet"
          description="Record what you can see and the field conditions. The first assessment will also list what is still missing, rather than filling gaps for you."
          icon={<LeafIcon size={24} />}
          action={
            <Link to={`/crops/${crop.id}/observations/new`} className="btn btn-primary">
              <PlusIcon size={17} />
              Record the first observation
            </Link>
          }
        />
      )}

      <section className="dashboard-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">History</p>
            <h2>Observation record</h2>
            <p className="muted">
              Newest first. Open any entry to compare its evidence with the current assessment.
            </p>
          </div>
          <span className="count-chip">{observations.length}</span>
        </div>

        {observations.length > 0 ? (
          <div className="obs-list card">
            {observations.map((observation) => (
              <ObservationItem key={observation.id} observation={observation} />
            ))}
          </div>
        ) : (
          <p className="muted">No observations recorded for this crop yet.</p>
        )}
      </section>

      <section className="danger-zone">
        <div>
          <h2>Delete this crop</h2>
          <p className="muted small">
            Removes the crop, its observations and any stored photos. The farm itself stays.
            This cannot be undone.
          </p>
          {deleteError && <InlineError message={deleteError} />}
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => void removeCrop()}
          disabled={deleting}
        >
          <TrashIcon size={16} />
          {deleting ? 'Deleting…' : 'Delete crop'}
        </button>
      </section>
    </div>
  );
}
