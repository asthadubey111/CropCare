import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CreateFarmRequest } from '@cropcare/shared';
import { api, errorMessage } from '../api/client';
import { useResource } from '../hooks/useResource';
import { CropCard } from '../components/CropCard';
import { CropForm } from '../components/forms/CropForm';
import { FarmForm } from '../components/forms/FarmForm';
import { PageHeader } from '../components/ui/PageHeader';
import {
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  SuccessNote,
} from '../components/ui/StateViews';
import {
  CalendarIcon,
  FarmIcon,
  LeafIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
} from '../components/ui/Icons';
import { formatArea, formatRelative } from '../lib/format';

export function FarmDetailPage() {
  const { farmId } = useParams<{ farmId: string }>();
  const navigate = useNavigate();
  const detail = useResource(() => api.farms.get(farmId ?? ''), [farmId]);

  const [editing, setEditing] = useState(false);
  const [addingCrop, setAddingCrop] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (detail.loading) return <LoadingState label="Loading farm…" />;
  if (detail.error || !detail.data) {
    return <ErrorState message={detail.error ?? 'Farm not found.'} onRetry={detail.reload} />;
  }

  const { farm, crops } = detail.data;
  const activeCount = crops.filter((summary) => summary.crop.status === 'active').length;
  const latestObservationAt = crops.reduce<string | null>((latest, summary) => {
    const observedAt = summary.latest?.observedAt;
    if (!observedAt) return latest;
    if (!latest || Date.parse(observedAt) > Date.parse(latest)) return observedAt;
    return latest;
  }, null);

  async function saveFarm(input: CreateFarmRequest) {
    await api.farms.update(farm.id, input);
    setEditing(false);
    setNotice('Farm details updated.');
    detail.reload();
  }

  async function removeFarm() {
    const confirmed = window.confirm(
      `Delete "${farm.name}"?\n\nThis also removes ${crops.length} ${
        crops.length === 1 ? 'crop' : 'crops'
      } and every observation and photo recorded for them. This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleteError(null);
    setDeleting(true);
    try {
      await api.farms.remove(farm.id);
      navigate('/farms', { replace: true });
    } catch (error) {
      setDeleteError(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Farm profile"
        title={farm.name}
        description={`${farm.village ? `${farm.village}, ` : ''}${farm.district}`}
        backTo="/farms"
        backLabel="All farms"
        actions={
          <>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setAddingCrop((current) => !current);
                setEditing(false);
                setNotice(null);
              }}
            >
              <PlusIcon size={17} />
              {addingCrop ? 'Close form' : 'Add crop'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setEditing((current) => !current);
                setAddingCrop(false);
                setNotice(null);
              }}
            >
              {editing ? 'Close editor' : 'Edit farm'}
            </button>
          </>
        }
      />

      {notice && <SuccessNote>{notice}</SuccessNote>}

      <section className="card farm-overview">
        <div className="farm-overview-meta">
          <span>
            <MapPinIcon size={15} />
            {farm.village ? `${farm.village}, ` : ''}
            {farm.district}
          </span>
          <span>
            <FarmIcon size={15} />
            {formatArea(farm.areaHectares)}
          </span>
          <span>
            <LeafIcon size={15} />
            {crops.length} {crops.length === 1 ? 'crop' : 'crops'} · {activeCount} active
          </span>
          <span>
            <CalendarIcon size={15} />
            {latestObservationAt
              ? `Last check ${formatRelative(latestObservationAt)}`
              : 'No field checks yet'}
          </span>
        </div>
        {farm.notes && <p className="farm-overview-notes">{farm.notes}</p>}
      </section>

      {editing && (
        <section className="panel form-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Edit profile</p>
              <h2>Farm details</h2>
            </div>
          </div>
          <FarmForm
            initial={farm}
            submitLabel="Save changes"
            onSubmit={saveFarm}
            onCancel={() => setEditing(false)}
          />
        </section>
      )}

      {addingCrop && (
        <section className="panel form-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">New crop</p>
              <h2>Add a crop to {farm.name}</h2>
            </div>
          </div>
          <CropForm
            farmId={farm.id}
            onCreated={() => {
              setAddingCrop(false);
              setNotice('Crop added. Record its first observation to start a risk history.');
              detail.reload();
            }}
            onCancel={() => setAddingCrop(false)}
          />
        </section>
      )}

      <section className="dashboard-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Plantings</p>
            <h2>Crops on this farm</h2>
            <p className="muted">
              Each crop has its own observation history and crop-specific rule set.
            </p>
          </div>
          <Link to="/observations/new" className="text-link">
            Record observation
          </Link>
        </div>

        {crops.length > 0 ? (
          <div className="crop-grid">
            {crops.map((summary) => (
              <CropCard key={summary.crop.id} summary={summary} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No crops on this farm yet"
            description="Add the crop you are growing now. You can add more crops at any time, each with its own history."
            icon={<LeafIcon size={24} />}
            action={
              !addingCrop ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setAddingCrop(true);
                    setEditing(false);
                  }}
                >
                  <PlusIcon size={17} />
                  Add a crop
                </button>
              ) : undefined
            }
          />
        )}
      </section>

      <section className="danger-zone">
        <div>
          <h2>Delete this farm</h2>
          <p className="muted small">
            Removes the farm, its crops, observations and stored photos. This cannot be
            undone.
          </p>
          {deleteError && <InlineError message={deleteError} />}
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => void removeFarm()}
          disabled={deleting}
        >
          <TrashIcon size={16} />
          {deleting ? 'Deleting…' : 'Delete farm'}
        </button>
      </section>
    </div>
  );
}
