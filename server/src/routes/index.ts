import { Router } from 'express';
import type { HealthResponse } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { notFoundHandler } from '../middleware/errorHandler';
import { createAuthRouter } from './auth';
import { createFarmRouter } from './farms';
import { createCropRouter } from './crops';
import { createObservationRouter } from './observations';
import { createUploadRouter } from './uploads';
import { createDashboardRouter } from './dashboard';
import { createMetaRouter } from './meta';

export function createApiRouter(deps: AppDeps, services: Services): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const body: HealthResponse = {
      status: 'ok',
      dataBackend: deps.config.dataBackend,
      storageBackend: deps.config.storageBackend,
      riskEngineVersion: deps.riskEngine.versions().join(' | '),
      time: new Date().toISOString(),
    };
    res.json(body);
  });

  router.use('/auth', createAuthRouter(deps, services));
  router.use('/farms', createFarmRouter(deps, services));
  router.use('/crops', createCropRouter(deps, services));
  router.use('/observations', createObservationRouter(deps, services));
  router.use('/uploads', createUploadRouter(deps));
  router.use('/dashboard', createDashboardRouter(deps, services));
  router.use('/meta', createMetaRouter(deps));
  router.use(notFoundHandler());

  return router;
}
