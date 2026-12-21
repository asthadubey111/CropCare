import { Router } from 'express';
import { z } from 'zod';
import type { CreateCropRequest, UpdateCropRequest } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';
import { parseOrThrow, validateBody } from '../middleware/validate';
import { createCropSchema, updateCropSchema } from '../schemas';

const idSchema = z.string().uuid('Invalid crop id.');
const listQuerySchema = z.object({
  farmId: z.string().uuid('Invalid farm id.').optional(),
});

export function createCropRouter(deps: AppDeps, services: Services): Router {
  const router = Router();
  router.use(authenticate(deps.tokens, deps.repos.users));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = parseOrThrow(listQuerySchema, req.query);
      res.json({ crops: await services.crops.listSummaries(currentUser(req).id, query.farmId) });
    }),
  );

  router.post(
    '/',
    validateBody(createCropSchema),
    asyncHandler(async (req, res) => {
      const crop = await services.crops.create(
        currentUser(req).id,
        req.body as CreateCropRequest,
      );
      res.status(201).json({ crop });
    }),
  );

  router.get(
    '/:cropId',
    asyncHandler(async (req, res) => {
      const cropId = parseOrThrow(idSchema, req.params.cropId);
      res.json(await services.crops.getDetail(currentUser(req).id, cropId));
    }),
  );

  router.patch(
    '/:cropId',
    validateBody(updateCropSchema),
    asyncHandler(async (req, res) => {
      const cropId = parseOrThrow(idSchema, req.params.cropId);
      const crop = await services.crops.update(
        currentUser(req).id,
        cropId,
        req.body as UpdateCropRequest,
      );
      res.json({ crop });
    }),
  );

  router.delete(
    '/:cropId',
    asyncHandler(async (req, res) => {
      const cropId = parseOrThrow(idSchema, req.params.cropId);
      res.json(await services.crops.remove(currentUser(req).id, cropId));
    }),
  );

  return router;
}
