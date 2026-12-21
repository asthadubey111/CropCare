import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CreateFarmRequest } from '@cropcare/shared';
import { api } from '../api/client';
import { useResource } from '../hooks/useResource';
import { FarmForm } from '../components/forms/FarmForm';
import { PageHeader } from '../components/ui/PageHeader';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNote,
} from '../components/ui/StateViews';
import {
  ChevronRightIcon,
  FarmIcon,
  MapPinIcon,
  PlusIcon,
} from '../components/ui/Icons';
import { formatArea, formatRelative } from '../lib/format';

export function FarmsPage() {
  const farms = useResource(() => api.farms.list(), []);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function createFarm(input: CreateFarmRequest) {
    await api.farms.create(input);
    setShowForm(false);
    setNotice('Farm added. Add a crop to start recording observations.');
    farms.reload();
  }

  const list = farms.data?.farms ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Your land"
        title="Farms"
        description="Farms group the crops you manage. Keep location and area accurate so comparisons over time stay meaningful."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setShowForm((current) => !current);
              setNotice(null);
            }}
          >
            <PlusIcon size={17} />
            {showForm ? 'Close form' : 'Add farm'}
          </button>
        }
      />

      {notice && <SuccessNote>{notice}</SuccessNote>}

      {showForm && (
        <section className="panel form-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">New farm</p>
              <h2>Add a farm profile</h2>
            </div>
          </div>
          <FarmForm
            submitLabel="Save farm"
            onSubmit={createFarm}
            onCancel={() => setShowForm(false)}
          />
        </section>
      )}

      {farms.loading && list.length === 0 && <LoadingState label="Loading your farms…" />}
      {farms.error && <ErrorState message={farms.error} onRetry={farms.reload} />}

      {!farms.loading && !farms.error && list.length === 0 && (
        <EmptyState
          title="No farms yet"
          description="Create your first farm to give your crops a home and to keep each field's history separate."
          icon={<FarmIcon size={24} />}
          action={
            !showForm ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowForm(true)}
              >
                <PlusIcon size={17} />
                Add your first farm
              </button>
            ) : undefined
          }
        />
      )}

      {list.length > 0 && (
        <div className="farm-grid">
          {list.map(({ farm, cropCount, activeCropCount, latestObservationAt }) => (
            <Link key={farm.id} to={`/farms/${farm.id}`} className="farm-card">
              <div className="farm-card-head">
                <span className="farm-mark">
                  <FarmIcon size={22} />
                </span>
                <div className="farm-card-title">
                  <h2>{farm.name}</h2>
                  <p className="muted small">
                    <MapPinIcon size={13} />
                    {farm.village ? `${farm.village}, ` : ''}
                    {farm.district} · {formatArea(farm.areaHectares)}
                  </p>
                </div>
                <span className="obs-chevron" aria-hidden="true">
                  <ChevronRightIcon size={18} />
                </span>
              </div>

              {farm.notes && <p className="farm-notes">{farm.notes}</p>}

              <div className="farm-stats">
                <div>
                  <strong>{cropCount}</strong>
                  <span>{cropCount === 1 ? 'Crop' : 'Crops'}</span>
                </div>
                <div>
                  <strong>{activeCropCount}</strong>
                  <span>Active</span>
                </div>
                <div>
                  <strong>{latestObservationAt ? formatRelative(latestObservationAt) : '—'}</strong>
                  <span>Last field check</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
