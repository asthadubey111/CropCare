import { Link, useParams } from 'react-router-dom';
import { cropDefinition, stageLabel } from '@cropcare/shared';
import { api } from '../api/client';
import { useResource } from '../hooks/useResource';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import { TrendChart } from '../components/TrendChart';
import { TrendChip } from '../components/ui/TrendChip';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { ChartIcon, InfoIcon, LeafIcon, PlusIcon } from '../components/ui/Icons';
import { formatDate, formatNumber } from '../lib/format';

export function TrendsPage() {
  const { cropId } = useParams<{ cropId: string }>();
  const detail = useResource(() => api.crops.get(cropId ?? ''), [cropId]);

  if (detail.loading) return <LoadingState label="Building the trend report…" />;
  if (detail.error || !detail.data) {
    return (
      <ErrorState message={detail.error ?? 'Crop not found.'} onRetry={detail.reload} />
    );
  }

  const { crop, farm, observations, trend } = detail.data;
  const definition = cropDefinition(crop.cropType);

  if (observations.length === 0) {
    return (
      <div>
        <PageHeader
          eyebrow="Trend report"
          title={`${definition.label} trend`}
          description={`${farm.name} · no observations recorded yet`}
          backTo={`/crops/${crop.id}`}
          backLabel="Back to crop"
        />
        <EmptyState
          title="A trend needs at least two observations"
          description="Record what you see today, then check the same plants again in a few days. The report will compare the scores and symptom frequency."
          icon={<ChartIcon size={24} />}
          action={
            <Link
              to={`/crops/${crop.id}/observations/new`}
              className="btn btn-primary"
            >
              <PlusIcon size={17} />
              Record an observation
            </Link>
          }
        />
      </div>
    );
  }

  const maxSymptomOccurrences = Math.max(
    ...trend.symptomFrequency.map((item) => item.occurrences),
    1,
  );
  const maxIndicatorOccurrences = Math.max(
    ...trend.topIndicators.map((item) => item.occurrences),
    1,
  );
  const highOrCritical = trend.series.filter(
    (point) => point.level === 'high' || point.level === 'critical',
  ).length;

  return (
    <div>
      <PageHeader
        eyebrow="Trend report"
        title={`${definition.label}${crop.variety ? ` · ${crop.variety}` : ''}`}
        description={`${farm.name} · ${formatNumber(trend.observationCount)} ${
          trend.observationCount === 1 ? 'observation' : 'observations'
        } across ${trend.spanDays === 0 ? 'one day' : `${trend.spanDays} days`}`}
        backTo={`/crops/${crop.id}`}
        backLabel="Back to crop"
        actions={
          <Link
            to={`/crops/${crop.id}/observations/new`}
            className="btn btn-primary"
          >
            <PlusIcon size={17} />
            Record follow-up
          </Link>
        }
      />

      <section className="card card-pad trend-hero">
        <div className="trend-hero-copy">
          <div className="assessment-badges">
            <TrendChip direction={trend.direction} delta={trend.delta} />
            {trend.latest && (
              <RiskBadge level={trend.latest.level} score={trend.latest.score} />
            )}
          </div>
          <h2>
            {trend.direction === 'insufficient_data'
              ? 'One more observation will start the trend'
              : trend.direction === 'improving'
                ? 'The warning pattern is easing'
                : trend.direction === 'worsening'
                  ? 'The warning pattern is intensifying'
                  : 'The warning pattern is broadly stable'}
          </h2>
          <p>{trend.narrative}</p>
        </div>

        <div className="trend-hero-stats">
          <div>
            <span className="trend-fact-value">{trend.latest?.score ?? '—'}</span>
            <span className="trend-fact-label">Latest score</span>
          </div>
          <div>
            <span className="trend-fact-value">{trend.averageScore ?? '—'}</span>
            <span className="trend-fact-label">Average score</span>
          </div>
          <div>
            <span className="trend-fact-value">
              {trend.delta !== null && trend.delta > 0 ? '+' : ''}
              {trend.delta ?? '—'}
            </span>
            <span className="trend-fact-label">Recent change</span>
          </div>
          <div>
            <span className="trend-fact-value">{highOrCritical}</span>
            <span className="trend-fact-label">High / critical results</span>
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <div className="section-head">
          <div>
            <p className="eyebrow">Score over time</p>
            <h2>Assessment history</h2>
            <p className="muted small">
              Chart shows the latest {formatNumber(trend.series.length)} assessments. Points are
              coloured by the risk category from each observation.
            </p>
          </div>
          {trend.earliest && trend.latest && (
            <span className="muted small">
              {formatDate(trend.earliest.observedAt)} → {formatDate(trend.latest.observedAt)}
            </span>
          )}
        </div>
        <TrendChart series={trend.series} />
        <div className="trend-interpretation">
          <InfoIcon size={16} />
          <p>
            A shift of at least <strong>6 points</strong> between the earlier and later halves of
            the series is reported as a change; smaller movements are treated as stable. This is
            a descriptive comparison, not a forecast.
          </p>
        </div>
      </section>

      <div className="report-grid">
        <section className="card card-pad">
          <div className="section-head section-head-tight">
            <div>
              <p className="eyebrow">Recurring signals</p>
              <h2>Symptom frequency</h2>
            </div>
          </div>
          {trend.symptomFrequency.length > 0 ? (
            <ul className="frequency-list">
              {trend.symptomFrequency.map((item) => (
                <li key={item.code}>
                  <div className="frequency-head">
                    <span>{item.label}</span>
                    <span className="muted small">
                      {item.occurrences}×{' '}
                      {item.severeCount > 0 && (
                        <span className="severe-note">{item.severeCount} severe</span>
                      )}
                    </span>
                  </div>
                  <div className="frequency-bar">
                    <span
                      style={{
                        width: `${Math.max(4, (item.occurrences / maxSymptomOccurrences) * 100)}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No symptoms were recorded in this series.</p>
          )}
        </section>

        <section className="card card-pad">
          <div className="section-head section-head-tight">
            <div>
              <p className="eyebrow">Explainability</p>
              <h2>Most frequent indicators</h2>
            </div>
          </div>
          {trend.topIndicators.length > 0 ? (
            <ul className="frequency-list frequency-list-neutral">
              {trend.topIndicators.map((item) => (
                <li key={item.ruleId}>
                  <div className="frequency-head">
                    <span>{item.label}</span>
                    <span className="muted small">{item.occurrences}×</span>
                  </div>
                  <div className="frequency-bar">
                    <span
                      style={{
                        width: `${Math.max(
                          4,
                          (item.occurrences / maxIndicatorOccurrences) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No risk rules matched in this series.</p>
          )}
          <p className="muted small frequency-foot">
            Counts show how often a rule contributed to an assessment. Contribution size is
            shown on each observation.
          </p>
        </section>
      </div>

      <section className="dashboard-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Source records</p>
            <h2>All observations</h2>
            <p className="muted">
              Newest first. Select a row to inspect the evidence behind that score.
            </p>
          </div>
          <span className="count-chip">{observations.length}</span>
        </div>

        <div className="table-wrap card">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Observed</th>
                <th scope="col">Stage</th>
                <th scope="col">Symptoms</th>
                <th scope="col">Score</th>
                <th scope="col">Risk</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((observation) => (
                <tr key={observation.id}>
                  <td>
                    <Link to={`/observations/${observation.id}`} className="table-link">
                      {formatDate(observation.observedAt)}
                    </Link>
                  </td>
                  <td>{stageLabel(crop.cropType, observation.growthStage)}</td>
                  <td>{observation.symptoms.length}</td>
                  <td>
                    <strong>{observation.assessment.score}</strong>
                  </td>
                  <td>
                    <RiskBadge
                      level={observation.assessment.level}
                      score={observation.assessment.score}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="disclosure-card disclosure-card-soft">
        <div className="disclosure-icon">
          <LeafIcon size={21} />
        </div>
        <div>
          <h2>How to read this report</h2>
          <p>
            Trends compare your own recorded scores. They cannot separate a real change in crop
            health from a change in what was recorded, so use the notes and photos alongside the
            numbers. A falling score is encouraging, not a guarantee of recovery.
          </p>
        </div>
      </section>
    </div>
  );
}
