import { Link } from 'react-router-dom';
import type { TrendSummary } from '@cropcare/shared';
import { formatNumber } from '../lib/format';
import { TrendChart } from './TrendChart';
import { TrendChip } from './ui/TrendChip';
import { ArrowRightIcon } from './ui/Icons';

interface TrendSummaryCardProps {
  trend: TrendSummary;
  cropId: string;
}

export function TrendSummaryCard({ trend, cropId }: TrendSummaryCardProps) {
  return (
    <section className="card card-pad trend-summary">
      <div className="section-head">
        <div>
          <p className="eyebrow">Over time</p>
          <h2>Risk trend</h2>
        </div>
        <TrendChip direction={trend.direction} delta={trend.delta} />
      </div>

      <p className="trend-narrative">{trend.narrative}</p>

      <div className="trend-facts">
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
          <span className="trend-fact-value">{formatNumber(trend.observationCount)}</span>
          <span className="trend-fact-label">
            {trend.observationCount === 1 ? 'Observation' : 'Observations'} over{' '}
            {trend.spanDays === 0 ? 'one day' : `${trend.spanDays} days`}
          </span>
        </div>
      </div>

      <TrendChart series={trend.series} />

      <Link to={`/crops/${cropId}/trends`} className="text-link">
        Open the full trend report
        <ArrowRightIcon size={16} />
      </Link>
    </section>
  );
}
