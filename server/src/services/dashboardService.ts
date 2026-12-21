import type { DashboardSummary } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { CropService } from './cropService';
import { decorateObservation } from './observationService';

const SEVEN_DAYS_MS = 7 * 86_400_000;

export interface DashboardService {
  get(ownerId: string): Promise<DashboardSummary>;
}

export function createDashboardService(
  { repos, images, now }: AppDeps,
  crops: CropService,
): DashboardService {
  return {
    async get(ownerId) {
      const [farms, summaries, recent] = await Promise.all([
        repos.farms.listByOwner(ownerId),
        crops.listSummaries(ownerId),
        repos.observations.listByOwner(ownerId, 200),
      ]);

      const cutoff = now().getTime() - SEVEN_DAYS_MS;
      const observations7d = recent.filter(
        (observation) => Date.parse(observation.observedAt) >= cutoff,
      ).length;

      const priorityCrops = summaries
        .filter((summary) => summary.latest !== null)
        .sort((a, b) => (b.latest?.score ?? 0) - (a.latest?.score ?? 0))
        .slice(0, 4);

      const recentObservations = await Promise.all(
        recent.slice(0, 10).map((observation) => decorateObservation(images, observation)),
      );

      return {
        stats: {
          farms: farms.length,
          activeCrops: summaries.filter((summary) => summary.crop.status === 'active').length,
          observations7d,
          cropsNeedingAttention: summaries.filter(
            (summary) =>
              summary.latest?.level === 'high' || summary.latest?.level === 'critical',
          ).length,
        },
        crops: summaries,
        priorityCrops,
        recentObservations,
        latestObservationAt: recent[0]?.observedAt ?? null,
      };
    },
  };
}
