import { Router } from 'express';

import type { AuthConfig } from '../auth/types';
import { getMe, login, logout, logoutAll, refresh, register } from '../auth/service';
import { createAuthenticate } from '../middleware/authenticate';
import { createAuthRateLimiters } from '../middleware/rate-limit';
import { validateBody } from '../middleware/validate';
import { loginSchema, refreshSchema, registerSchema } from './auth-schemas';

export interface AuthRouterDependencies {
  config: AuthConfig;
  rateLimits: {
    windowMs: number;
    loginMax: number;
    registerMax: number;
  };
}

export function createAuthRouter({ config, rateLimits }: AuthRouterDependencies): Router {
  const router = Router();
  const authenticate = createAuthenticate(config);
  const limiters = createAuthRateLimiters(rateLimits);

  router.post(
    '/register',
    limiters.register,
    validateBody(registerSchema),
    async (request, response) => {
      const payload = await register(request.body, config);
      response.status(201).json(payload);
    },
  );

  router.post('/login', limiters.login, validateBody(loginSchema), async (request, response) => {
    const payload = await login(request.body, config);
    response.status(200).json(payload);
  });

  router.post('/refresh', validateBody(refreshSchema), async (request, response) => {
    const payload = await refresh(request.body, config);
    response.status(200).json(payload);
  });

  router.post('/logout', authenticate, async (request, response) => {
    await logout(
      {
        userId: request.auth!.userId,
        sessionId: request.auth!.sessionId,
      },
      config,
    );
    response.status(200).json({ success: true });
  });

  router.post('/logout-all', authenticate, async (request, response) => {
    const revokedCount = await logoutAll(request.auth!.userId, config);
    response.status(200).json({ success: true, revokedCount });
  });

  router.get('/me', authenticate, async (request, response) => {
    const payload = await getMe(request.auth!.userId);
    response.status(200).json(payload);
  });

  return router;
}
