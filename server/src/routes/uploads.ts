import { Router } from 'express';
import type { AppDeps } from '../deps';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';
import { rateLimit } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { uploadImageSchema } from '../schemas';
import { parseImageDataUrl } from '../services/imageService';

export function createUploadRouter(deps: AppDeps): Router {
  const router = Router();
  router.use(authenticate(deps.tokens, deps.repos.users));

  router.post(
    '/',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 40, keyPrefix: 'upload' }),
    validateBody(uploadImageSchema),
    asyncHandler(async (req, res) => {
      const body = req.body as { dataUrl: string; filename?: string };
      const parsed = parseImageDataUrl(body.dataUrl, deps.config.maxUploadBytes);
      const stored = await deps.images.put({
        ownerId: currentUser(req).id,
        data: parsed.buffer,
        extension: parsed.extension,
      });
      res.status(201).json({ imagePath: stored.imagePath, url: stored.url });
    }),
  );

  return router;
}
