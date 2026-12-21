import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CONFIDENCE_META,
  DISCLAIMER,
  IRRIGATION_CHOICES,
  RAINFALL_CHOICES,
  SEVERITY_CHOICES,
  SOIL_MOISTURE_CHOICES,
  cropDefinition,
  stageLabel,
  symptomLabel,
} from '@cropcare/shared';
import { api, errorMessage, mediaUrl } from '../api/client';
import { useResource } from '../hooks/useResource';
import { GuidanceList } from '../components/GuidanceList';
import { IndicatorList } from '../components/IndicatorList';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import { ScoreDial } from '../components/ui/ScoreDial';
import {
  ErrorState,
  InlineError,
  LoadingState,
} from '../components/ui/StateViews';
import {
  AlertIcon,
  CalendarIcon,
  CameraIcon,
  InfoIcon,
  PlusIcon,
  TrashIcon,
} from '../components/ui/Icons';
import { formatDateTime, formatRelative } from '../lib/format';

function choiceLabel<T extends string>(
  choices: Array<{ value: T; label: string }>,
  value: T,
): string {
  return choices.find((choice) => choice.value === value)?.label ?? value;
}

export function ObservationDetailPage() {
  const { observationId } = useParams<{ observationId: string }>();
  const navigate = useNavigate();
  const resource = useResource(
    () => api.observations.get(observationId ?? ''),
    [observationId],
  );

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (resource.loading) return <LoadingState label="Loading observation…" />;
  if (resource.error || !resource.data) {
    return (
      <ErrorState
        message={resource.error ?? 'Observation not found.'}
        onRetry={resource.reload}
      />
    );
  }

  const { observation } = resource.data;
  const { assessment } = observation;
  const definition = cropDefinition(observation.cropType);
  const stage = stageLabel(observation.cropType, observation.growthStage);
  const image = mediaUrl(observation.imageUrl);

  const contextRows = [
    {
      label: 'Irrigation',
      value: choiceLabel(IRRIGATION_CHOICES, observation.context.irrigation),
    },
    {
      label: 'Rain in last 7 days',
      value: choiceLabel(RAINFALL_CHOICES, observation.context.rainfall),
    },
    {
      label: 'Soil moisture',
      value: choiceLabel(SOIL_MOISTURE_CHOICES, observation.context.soilMoisture),
    },
    {
      label: 'Pest or insect seen',
      value: observation.context.pestSighted ? 'Yes' : 'No',
    },
  ];

  async function removeObservation() {
    const confirmed = window.confirm(
      'Delete this observation?\n\nIt will be removed from the crop history and trend, and any photo will be deleted. This cannot be undone.',
    );
    if (!confirmed) return;

    setDeleteError(null);
    setDeleting(true);
    try {
      await api.observations.remove(observation.id);
      navigate(`/crops/${observation.cropId}`, { replace: true });
    } catch (error) {
      setDeleteError(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${definition.emoji} ${definition.label} · field observation`}
        title={formatDateTime(observation.observedAt)}
        description={`${stage} stage · recorded ${formatRelative(observation.observedAt)}`}
        backTo={`/crops/${observation.cropId}`}
        backLabel="Back to crop"
        actions={
          <Link
            to={`/crops/${observation.cropId}/observations/new`}
            className="btn btn-primary"
          >
            <PlusIcon size={17} />
            Record follow-up
          </Link>
        }
      />

      <div className="detail-columns observation-detail">
        <section className={`card assessment-card level-${assessment.level}`}>
          <div className="assessment-top">
            <ScoreDial score={assessment.score} level={assessment.level} size={176} />
            <div className="assessment-copy">
              <div className="assessment-badges">
                <RiskBadge level={assessment.level} score={assessment.score} />
                <span className={`confidence-chip confidence-${assessment.confidence}`}>
                  {CONFIDENCE_META[assessment.confidence].label}
                </span>
              </div>
              <h2>{assessment.headline}</h2>
              <p>{assessment.summary}</p>
              <p className="muted small">
                {CONFIDENCE_META[assessment.confidence].description}
              </p>
            </div>
          </div>

          <div className="assessment-body">
            <div className="subsection">
              <div className="subsection-head">
                <h3>Why this score</h3>
                <span className="muted small">
                  contributions add up to {assessment.score}
                </span>
              </div>
              <IndicatorList indicators={assessment.indicators} />
            </div>

            {assessment.dataGaps.length > 0 && (
              <div className="data-gaps">
                <h3>What was missing</h3>
                <p className="muted small">
                  Missing details lower confidence. They are never inferred from other fields.
                </p>
                <ul>
                  {assessment.dataGaps.map((gap) => (
                    <li key={gap}>
                      <InfoIcon size={14} />
                      {gap}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="rule-foot">
              Rule set {assessment.ruleSetId} v{assessment.ruleSetVersion} · evaluated{' '}
              {formatDateTime(assessment.evaluatedAt)}
            </p>
          </div>
        </section>

        <aside className="observation-side">
          <section className="card card-pad">
            <div className="section-head section-head-tight">
              <div>
                <p className="eyebrow">Recorded details</p>
                <h2>What you entered</h2>
              </div>
              <CalendarIcon size={19} />
            </div>

            <dl className="meta-list">
              {contextRows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="subsection">
              <h3>Symptoms</h3>
              <ul className="symptom-chips">
                {observation.symptoms.map((symptom) => {
                  const severityLabel =
                    SEVERITY_CHOICES.find((choice) => choice.value === symptom.severity)
                      ?.label ?? symptom.severity;
                  return (
                    <li
                      key={symptom.code}
                      className={`severity-chip severity-chip-${symptom.severity}`}
                    >
                      <span>{symptomLabel(observation.cropType, symptom.code)}</span>
                      <strong>{severityLabel}</strong>
                    </li>
                  );
                })}
              </ul>
            </div>

            {observation.notes && (
              <div className="subsection">
                <h3>Field notes</h3>
                <p className="notes-text">{observation.notes}</p>
              </div>
            )}

            {image && (
              <figure className="photo-frame">
                <img src={image} alt={`Observation photo from ${formatDateTime(observation.observedAt)}`} />
                <figcaption>
                  <CameraIcon size={13} /> Stored privately with this observation.
                </figcaption>
              </figure>
            )}
          </section>

          <section className="card card-pad guidance-card">
            <p className="eyebrow">Next steps</p>
            <h2>What to consider</h2>
            <p className="muted small">
              General, low-regret actions for this recorded pattern. They do not identify a
              cause and are not a treatment plan.
            </p>
            <GuidanceList guidance={assessment.guidance} />
          </section>
        </aside>
      </div>

      <section className="disclosure-card">
        <div className="disclosure-icon">
          <AlertIcon size={21} />
        </div>
        <div>
          <h2>Important limits</h2>
          <p>{assessment.disclosure || DISCLAIMER}</p>
          <p className="small">
            If symptoms are spreading quickly, affecting young plants or threatening your
            harvest, contact a qualified extension officer or agriculture professional. Do not
            apply a pesticide or fertilizer based on this score alone.
          </p>
        </div>
      </section>

      <section className="danger-zone">
        <div>
          <h2>Delete this observation</h2>
          <p className="muted small">
            Removes it from the crop history and recalculates later trend summaries. Any photo
            is also deleted. This cannot be undone.
          </p>
          {deleteError && <InlineError message={deleteError} />}
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => void removeObservation()}
          disabled={deleting}
        >
          <TrashIcon size={16} />
          {deleting ? 'Deleting…' : 'Delete observation'}
        </button>
      </section>
    </div>
  );
}
