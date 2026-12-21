import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useResource } from '../hooks/useResource';
import { CropCard } from '../components/CropCard';
import { ObservationItem } from '../components/ObservationItem';
import { ErrorState, LoadingState } from '../components/ui/StateViews';
import {
  AlertIcon,
  ArrowRightIcon,
  BookIcon,
  CalendarIcon,
  ChartIcon,
  FarmIcon,
  InfoIcon,
  LeafIcon,
  PlusIcon,
  ShieldIcon,
} from '../components/ui/Icons';
import {
  formatDate,
  formatNumber,
  formatRelative,
  formatWeekday,
} from '../lib/format';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const dashboard = useResource(() => api.dashboard.get(), []);

  if (dashboard.loading) return <LoadingState label="Gathering your field summary…" />;
  if (dashboard.error) {
    return <ErrorState message={dashboard.error} onRetry={dashboard.reload} />;
  }

  const data = dashboard.data;
  if (!data || !user) return null;

  const firstName = user.displayName.split(/\s+/)[0] ?? user.displayName;
  const hasCrops = data.crops.length > 0;
  const hasFarms = data.stats.farms > 0;

  return (
    <div className="dashboard">
      <header className="dashboard-hero">
        <div className="dashboard-hero-text">
          <p className="eyebrow">
            {formatWeekday()} · {formatDate(new Date().toISOString())}
          </p>
          <h1>
            {greeting()}, {firstName}
          </h1>
          <p className="page-subtitle">
            {data.latestObservationAt
              ? `Last field check ${formatRelative(data.latestObservationAt)}.`
              : 'Your field record starts with the first observation.'}{' '}
            {data.stats.cropsNeedingAttention > 0
              ? `${data.stats.cropsNeedingAttention} ${
                  data.stats.cropsNeedingAttention === 1 ? 'crop needs' : 'crops need'
                } a closer look.`
              : 'No high-risk crop patterns in the latest assessments.'}
          </p>
        </div>
        <div className="hero-actions">
          <Link
            to={hasCrops ? '/observations/new' : '/farms'}
            className="btn btn-primary"
          >
            <PlusIcon size={17} />
            {hasCrops ? 'Record observation' : 'Add your first crop'}
          </Link>
          <Link to="/farms" className="btn btn-secondary">
            <FarmIcon size={17} />
            Farms
          </Link>
        </div>
      </header>

      {!hasFarms && (
        <section className="card onboarding">
          <div className="onboarding-head">
            <span className="onboarding-mark">
              <LeafIcon size={24} />
            </span>
            <div>
              <p className="eyebrow">Start here</p>
              <h2>Three steps to your first early warning</h2>
              <p className="muted">
                Nothing is assumed about your farm. You add only what you know, and the first
                assessment will tell you which context is still missing.
              </p>
            </div>
          </div>
          <ol className="onboarding-steps">
            <li>
              <span className="onboarding-number">1</span>
              <div>
                <strong>Create a farm profile</strong>
                <p>Name, location and area give your crops a shared home.</p>
                <Link to="/farms" className="text-link">
                  Add a farm <ArrowRightIcon size={15} />
                </Link>
              </div>
            </li>
            <li>
              <span className="onboarding-number">2</span>
              <div>
                <strong>Add a crop</strong>
                <p>Choose the crop type, planting date and area under that crop.</p>
              </div>
            </li>
            <li>
              <span className="onboarding-number">3</span>
              <div>
                <strong>Record what you see</strong>
                <p>Symptoms and field conditions become an explainable risk score.</p>
              </div>
            </li>
          </ol>
        </section>
      )}

      <section className="stat-grid" aria-label="Field summary">
        <article className="stat-card">
          <span className="stat-icon">
            <FarmIcon size={20} />
          </span>
          <span className="stat-value">{formatNumber(data.stats.farms)}</span>
          <span className="stat-label">
            {data.stats.farms === 1 ? 'Farm' : 'Farms'} in your record
          </span>
        </article>
        <article className="stat-card">
          <span className="stat-icon">
            <LeafIcon size={20} />
          </span>
          <span className="stat-value">{formatNumber(data.stats.activeCrops)}</span>
          <span className="stat-label">Active crops</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon">
            <CalendarIcon size={20} />
          </span>
          <span className="stat-value">{formatNumber(data.stats.observations7d)}</span>
          <span className="stat-label">Observations in the last 7 days</span>
        </article>
        <article
          className={`stat-card${
            data.stats.cropsNeedingAttention > 0 ? ' stat-attention' : ''
          }`}
        >
          <span className="stat-icon">
            {data.stats.cropsNeedingAttention > 0 ? (
              <AlertIcon size={20} />
            ) : (
              <ShieldIcon size={20} />
            )}
          </span>
          <span className="stat-value">{formatNumber(data.stats.cropsNeedingAttention)}</span>
          <span className="stat-label">Crops flagged high or critical</span>
        </article>
      </section>

      {hasCrops && data.stats.observations7d === 0 && (
        <div className="banner banner-info">
          <InfoIcon size={18} />
          <div>
            <strong>No observations in the last week.</strong>
            <span>
              A short follow-up now keeps the trend meaningful. Comparing notes from the same
              row is more useful than a one-off score.
            </span>
          </div>
        </div>
      )}

      <section className="dashboard-section" id="priority-crops">
        <div className="section-head">
          <div>
            <p className="eyebrow">Watch list</p>
            <h2>Priority crops</h2>
            <p className="muted">
              Ranked by the latest risk score — not by urgency alone. Open a crop to see exactly
              which rules contributed.
            </p>
          </div>
          <Link to="/farms" className="text-link">
            All farms <ArrowRightIcon size={15} />
          </Link>
        </div>

        {hasCrops ? (
          <div className="crop-grid">
            {data.priorityCrops.map((summary) => (
              <CropCard key={summary.crop.id} summary={summary} />
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            <p className="muted">
              No crop assessments yet. Add a crop to a farm, then record the first observation.
            </p>
            <Link to="/farms" className="btn btn-secondary btn-sm">
              Go to farms
            </Link>
          </div>
        )}
      </section>

      <div className="dashboard-columns">
        <section className="card card-pad" id="recent-observations">
          <div className="section-head">
            <div>
              <p className="eyebrow">Field log</p>
              <h2>Recent observations</h2>
            </div>
            {hasCrops && (
              <Link to="/observations/new" className="btn btn-ghost btn-sm">
                <PlusIcon size={15} />
                Record
              </Link>
            )}
          </div>

          {data.recentObservations.length > 0 ? (
            <div className="obs-list">
              {data.recentObservations.slice(0, 6).map((observation) => (
                <ObservationItem
                  key={observation.id}
                  observation={observation}
                  showCrop
                />
              ))}
            </div>
          ) : (
            <div className="empty-inline">
              <p className="muted">
                No observations recorded yet. When you add one, its score and full explanation
                appear here.
              </p>
              {hasCrops && (
                <Link to="/observations/new" className="btn btn-secondary btn-sm">
                  <PlusIcon size={15} />
                  Record the first observation
                </Link>
              )}
            </div>
          )}
        </section>

        <aside className="dashboard-aside">
          <section className="card card-pad method-card">
            <span className="method-icon">
              <ChartIcon size={21} />
            </span>
            <h2>How the score is built</h2>
            <p className="muted small">
              Each matched rule adds risk points. Rules combine with a noisy-OR model, so the
              score never exceeds 100 and every point is attributable to a named indicator.
            </p>
            <ul className="method-list">
              <li>
                <span className="method-dot level-low" aria-hidden="true" />
                <strong>Low</strong> under 25
              </li>
              <li>
                <span className="method-dot level-moderate" aria-hidden="true" />
                <strong>Moderate</strong> 25–49
              </li>
              <li>
                <span className="method-dot level-high" aria-hidden="true" />
                <strong>High</strong> 50–74
              </li>
              <li>
                <span className="method-dot level-critical" aria-hidden="true" />
                <strong>Critical</strong> 75+
              </li>
            </ul>
            <Link to="/about" className="text-link">
              <BookIcon size={15} />
              Method, limits and safety
            </Link>
          </section>

          <section className="card card-pad aside-promise">
            <h2>What this is not</h2>
            <p className="muted small">
              The score does not name a pest, disease or nutrient disorder. It flags patterns
              that deserve a closer look and keeps the reasoning visible so you can disagree.
            </p>
            <p className="small aside-promise-note">
              <ShieldIcon size={15} />
              High or critical results recommend inspection and advice — never a chemical
              prescription.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
