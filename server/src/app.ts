import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';

import type { AuthConfig } from './auth/types';
import type { AppLogger } from './lib/logger';
import { createErrorHandler, createNotFoundHandler } from './middleware/error-handler';
import { createSocietyRateLimiters } from './middleware/rate-limit';
import { createRequestLogger } from './middleware/request-logger';
import { createAuthRouter } from './routes/auth';
import { createHealthHandlers } from './routes/health';
import { createHouseholdRouter } from './routes/household';
import { createSocietyRouter } from './routes/society';
import type { SocietyConfig } from './societies/types';

export interface AuthAppDependencies {
  config: AuthConfig;
  rateLimits: {
    windowMs: number;
    loginMax: number;
    registerMax: number;
  };
}

export interface SocietyAppDependencies {
  config: SocietyConfig;
  rateLimits: {
    windowMs: number;
    inviteMax: number;
  };
  exposeDevelopmentTokens: boolean;
}

export interface AppDependencies {
  logger: AppLogger;
  corsOrigins: string[];
  isDatabaseReady: () => boolean;
  auth?: AuthAppDependencies;
  society?: SocietyAppDependencies;
}

export function createApp({
  logger,
  corsOrigins,
  isDatabaseReady,
  auth,
  society,
}: AppDependencies): Express {
  const app = express();
  const health = createHealthHandlers(isDatabaseReady);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins.includes('*') ? '*' : corsOrigins,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Idempotency-Key',
        'X-Society-Id',
        'X-Bootstrap-Token',
        'X-Request-Id',
      ],
      maxAge: 86_400,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(createRequestLogger(logger));

  app.get('/health/live', health.live);
  app.get('/health/ready', health.ready);

  const api = Router();
  api.get('/health/live', health.live);
  api.get('/health/ready', health.ready);
  if (auth) {
    api.use('/auth', createAuthRouter(auth));
  }
  if (society && auth) {
    api.use(
      '/societies',
      createSocietyRouter({
        authConfig: auth.config,
        societyConfig: society.config,
        rateLimits: createSocietyRateLimiters(society.rateLimits),
        exposeDevelopmentTokens: society.exposeDevelopmentTokens,
      }),
    );
    api.use('/societies', createHouseholdRouter({ authConfig: auth.config }));
  }
  app.use('/api/v1', api);

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));

  return app;
}
