import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cropDefinition } from '@cropcare/shared';
import { api } from '../api/client';
import { useResource } from '../hooks/useResource';
import { ObservationForm } from '../components/forms/ObservationForm';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/ui/StateViews';
import {
  AlertIcon,
  ArrowLeftIcon,
  FarmIcon,
  LeafIcon,
  PlusIcon,
} from '../components/ui/Icons';
import { formatRelative } from '../lib/format';

export function NewObservationPage() {
  const { cropId } = useParams<{ cropId: string }>();
  const crops = useResource(() => api.crops.list(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (crops.loading && !crops.data) {
    return <LoadingState label="Loading your crops…" />;
  }
  if (crops.error) {
    return <ErrorState message={crops.error} onRetry={crops.reload} />;
  }

  const summaries = crops.data?.crops ?? [];
  const activeId = cropId ?? selectedId;
  const selected = summaries.find((summary) => summary.crop.id === activeId) ?? null;

  if (summaries.length === 0) {
    return (
      <div>
        <PageHeader
          eyebrow="New record"
          title="Record an observation"
          description="Observations attach to a crop, so add a farm and crop first."
          backTo="/dashboard"
          backLabel="Dashboard"
        />
        <EmptyState
          title="No crops to observe yet"
          description="Create a farm, add the crop you are growing and then return here to record what you see."
          icon={<LeafIcon size={24} />}
          action={
            <Link to="/farms" className="btn btn-primary">
              <FarmIcon size={17} />
              Set up a farm
            </Link>
          }
        />
      </div>
    );
  }

  if (cropId && !selected) {
    return (
      <div>
        <PageHeader
          eyebrow="New record"
          title="Crop not found"
          description="This crop may have been deleted, or it belongs to another account."
          backTo="/farms"
          backLabel="All farms"
        />
        <EmptyState
          title="We could not find that crop"
          description="Choose another crop from your farms and try again."
          icon={<AlertIcon size={24} />}
          action={
            <Link to="/observations/new" className="btn btn-primary">
              Choose a crop
            </Link>
          }
        />
      </div>
    );
  }

  if (!selected) {
    return (
      <div>
        <PageHeader
          eyebrow="New record"
          title="Record an observation"
          description="Start by choosing the crop you inspected. The symptom list and growth stages adapt to the crop."
          backTo="/dashboard"
          backLabel="Dashboard"
        />

        <section className="card card-pad crop-picker">
          <div className="section-head">
            <div>
              <p className="eyebrow">Step 1</p>
              <h2>Which crop are you checking?</h2>
              <p className="muted">
                Open a crop&apos;s record at any time to see its existing history.
              </p>
            </div>
          </div>

          <div className="crop-picker-grid">
            {summaries.map(({ crop, farmName, latest, observationCount }) => {
              const definition = cropDefinition(crop.cropType);
              return (
                <button
                  key={crop.id}
                  type="button"
                  className="crop-choice"
                  onClick={() => setSelectedId(crop.id)}
                >
                  <span className="crop-choice-emoji" aria-hidden="true">
                    {definition.emoji}
                  </span>
                  <span className="crop-choice-body">
                    <strong>
                      {definition.label}
                      {crop.variety ? ` · ${crop.variety}` : ''}
                    </strong>
                    <span className="muted small">
                      {farmName} · {observationCount}{' '}
                      {observationCount === 1 ? 'observation' : 'observations'}
                    </span>
                    <span className="muted small">
                      {latest
                        ? `Last check ${formatRelative(latest.observedAt)}`
                        : 'No observations yet'}
                    </span>
                  </span>
                  {latest ? (
                    <RiskBadge level={latest.level} score={latest.score} />
                  ) : (
                    <span className="chip chip-muted">New</span>
                  )}
                  <PlusIcon size={17} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  const definition = cropDefinition(selected.crop.cropType);

  return (
    <div>
      <PageHeader
        eyebrow="New field record"
        title={`Observe ${definition.label.toLowerCase()}`}
        description="Record only what you can actually see. Missing details are reported as gaps, not guessed."
        backTo={cropId ? `/crops/${selected.crop.id}` : '/dashboard'}
        backLabel={cropId ? 'Back to crop' : 'Dashboard'}
        actions={
          !cropId ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSelectedId(null)}
            >
              <ArrowLeftIcon size={16} />
              Change crop
            </button>
          ) : undefined
        }
      />

      {selected.crop.status !== 'active' && (
        <div className="banner banner-warning">
          <AlertIcon size={18} />
          <div>
            <strong>
              This crop is marked {selected.crop.status === 'harvested' ? 'harvested' : 'archived'}.
            </strong>
            <span>
              You can still record a late observation, but it will be compared with the older
              history. Reopen the crop from its detail page if it is active again.
            </span>
          </div>
        </div>
      )}

      <ObservationForm key={selected.crop.id} crop={selected.crop} />
    </div>
  );
}
