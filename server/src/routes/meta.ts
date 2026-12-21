import { Router } from 'express';
import { CROP_DEFINITIONS, USER_ROLE_CHOICES } from '@cropcare/shared';
import type { CropType } from '@cropcare/shared';
import type { AppDeps } from '../deps';

/** Public catalog and rule-set metadata, useful for API consumers and QA. */
export function createMetaRouter(deps: AppDeps): Router {
  const router = Router();

  router.get('/crops', (_req, res) => {
    res.json({ crops: Object.values(CROP_DEFINITIONS), roles: USER_ROLE_CHOICES });
  });

  router.get('/ruleset', (_req, res) => {
    const cropTypes = Object.keys(CROP_DEFINITIONS) as CropType[];
    res.json({
      strategies: cropTypes.map((cropType) => ({
        cropType,
        ...deps.riskEngine.describe(cropType),
      })),
      versions: deps.riskEngine.versions(),
    });
  });

  return router;
}
