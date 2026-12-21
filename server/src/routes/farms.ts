import { Router } from 'express';
import { z } from 'zod';
import type { CreateFarmRequest, UpdateFarmRequest } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';
import { parseOrThrow, validateBody } from '../middleware/validate';
import { createFarmSchema, updateFarmSchema } from '../schemas';

const idSchema = z.string().uuid('Invalid farm id.');

export function createFarmRouter(deps: AppDeps, services: Services): Router {
  const router = Router();
  router.use(authenticate(deps.tokens, deps.repos.users));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      res.json({ farms: await services.farms.list(currentUser(req).id) });
    }),
  );

  router.post(
    '/',
    validateBody(createFarmSchema),
    asyncHandler(async (req, res) => {
      const farm = await services.farms.create(
        currentUser(req).id,
        req.body as CreateFarmRequest,
      );
      res.status(201).json({ farm });
    }),
  );

  router.get(
    '/:farmId',
    asyncHandler(async (req, res) => {
      const farmId = parseOrThrow(idSchema, req.params.farmId);
      res.json(await services.farms.getDetail(currentUser(req).id, farmId));
    }),
  );

  router.patch(
    '/:farmId',
    validateBody(updateFarmSchema),
    asyncHandler(async (req, res) => {
      const farmId = parseOrThrow(idSchema, req.params.farmId);
      const farm = await services.farms.update(
        currentUser(req).id,
        farmId,
        req.body as UpdateFarmRequest,
      );
      res.json({ farm });
    }),
  );

  router.delete(
    '/:farmId',
    asyncHandler(async (req, res) => {
      const farmId = parseOrThrow(idSchema, req.params.farmId);
      res.json(await services.farms.remove(currentUser(req).id, farmId));
    }),
  );

  return router;
}
