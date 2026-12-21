import { Router } from 'express';
import { z } from 'zod';
import type { CreateObservationRequest } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';
import { parseOrThrow, validateBody } from '../middleware/validate';
import { createObservationSchema, listObservationsQuerySchema } from '../schemas';

const idSchema = z.string().uuid('Invalid observation id.');

export function createObservationRouter(deps: AppDeps, services: Services): Router {
  const router = Router();
  router.use(authenticate(deps.tokens, deps.repos.users));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = parseOrThrow(listObservationsQuerySchema, req.query);
      const observations = await services.observations.list(currentUser(req).id, {
        cropId: query.cropId,
        limit: query.limit,
      });
      res.json({ observations });
    }),
  );

  router.post(
    '/',
    validateBody(createObservationSchema),
    asyncHandler(async (req, res) => {
      const observation = await services.observations.create(
        currentUser(req).id,
        req.body as CreateObservationRequest,
      );
      res.status(201).json({ observation });
    }),
  );

  router.get(
    '/:observationId',
    asyncHandler(async (req, res) => {
      const observationId = parseOrThrow(idSchema, req.params.observationId);
      const observation = await services.observations.get(
        currentUser(req).id,
        observationId,
      );
      res.json({ observation });
    }),
  );

  router.delete(
    '/:observationId',
    asyncHandler(async (req, res) => {
      const observationId = parseOrThrow(idSchema, req.params.observationId);
      res.json(await services.observations.remove(currentUser(req).id, observationId));
    }),
  );

  return router;
}
