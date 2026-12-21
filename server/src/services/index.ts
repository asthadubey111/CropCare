import type { AppDeps } from '../deps';
import { createAuthService } from './authService';
import { createCropService } from './cropService';
import { createDashboardService } from './dashboardService';
import { createFarmService } from './farmService';
import { createObservationService } from './observationService';
import { createSeedService } from './seedService';

export function createServices(deps: AppDeps) {
  const crops = createCropService(deps);
  const farms = createFarmService(deps, crops);
  const observations = createObservationService(deps);
  const auth = createAuthService(deps);
  const dashboard = createDashboardService(deps, crops);
  const seed = createSeedService(deps, { auth, farms, crops, observations });

  return { auth, farms, crops, observations, dashboard, seed };
}

export type Services = ReturnType<typeof createServices>;
