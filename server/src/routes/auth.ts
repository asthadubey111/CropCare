import { Router } from 'express';
import type { LoginRequest, RegisterRequest } from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { Services } from '../services';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { currentUser } from '../middleware/currentUser';
import { rateLimit } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema } from '../schemas';

export function createAuthRouter(deps: AppDeps, services: Services): Router {
  const router = Router();

  router.post(
    '/register',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 10, keyPrefix: 'register' }),
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const result = await services.auth.register(req.body as RegisterRequest);
      res.status(201).json(result);
    }),
  );

  router.post(
    '/login',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: 'login' }),
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await services.auth.login(req.body as LoginRequest);
      res.json(result);
    }),
  );

  router.get(
    '/me',
    authenticate(deps.tokens, deps.repos.users),
    asyncHandler(async (req, res) => {
      res.json({ user: currentUser(req) });
    }),
  );

  return router;
}
