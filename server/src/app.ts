import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';

import type { AuthConfig } from './auth/types';
import type { AppLogger } from './lib/logger';
import { createErrorHandler, createNotFoundHandler } from './middleware/error-handler';
import { createRequestLogger } from './middleware/request-logger';
import { createAuthRouter } from './routes/auth';
import { createHealthHandlers } from './routes/health';

export interface AuthAppDependencies {
  config: AuthConfig;
  rateLimits: {
    windowMs: number;
    loginMax: number;
    registerMax: number;
  };
}

export interface AppDependencies {
  logger: AppLogger;
  corsOrigins: string[];
  isDatabaseReady: () => boolean;
  auth?: AuthAppDependencies;
}

export function createApp({
  logger,
  corsOrigins,
  isDatabaseReady,
  auth,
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
  app.use('/api/v1', api);

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));

  return app;
}
