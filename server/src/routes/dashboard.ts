import { Router } from 'express';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';

export function createDashboardRouter(deps: AppDeps, services: Services): Router {
  const router = Router();
  router.use(authenticate(deps.tokens, deps.repos.users));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      res.json(await services.dashboard.get(currentUser(req).id));
    }),
  );

  return router;
}
