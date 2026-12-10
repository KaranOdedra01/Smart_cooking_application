import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';

import type { AppLogger } from './lib/logger';
import { createErrorHandler, createNotFoundHandler } from './middleware/error-handler';
import { createRequestLogger } from './middleware/request-logger';
import { createHealthHandlers } from './routes/health';

export interface AppDependencies {
  logger: AppLogger;
  corsOrigins: string[];
  isDatabaseReady: () => boolean;
}

export function createApp({ logger, corsOrigins, isDatabaseReady }: AppDependencies): Express {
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
  app.use('/api/v1', api);

  app.use(createNotFoundHandler());
  app.use(createErrorHandler(logger));

  return app;
}
