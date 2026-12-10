import type { RequestHandler } from 'express';
import type { HealthStatus } from '@smartcook/contracts';
import { SERVICE_NAME } from '@smartcook/contracts';

function timestamp(): string {
  return new Date().toISOString();
}

export interface HealthHandlers {
  live: RequestHandler;
  ready: RequestHandler;
}

export function createHealthHandlers(isDatabaseReady: () => boolean): HealthHandlers {
  const live: RequestHandler = (_req, res) => {
    const payload: HealthStatus = {
      status: 'ok',
      service: SERVICE_NAME,
      timestamp: timestamp(),
      uptimeSeconds: process.uptime(),
    };

    res.status(200).json(payload);
  };

  const ready: RequestHandler = (_req, res) => {
    const databaseReady = isDatabaseReady();
    const payload: HealthStatus = {
      status: databaseReady ? 'ready' : 'not_ready',
      service: SERVICE_NAME,
      timestamp: timestamp(),
      checks: { database: databaseReady ? 'up' : 'down' },
    };

    res.status(databaseReady ? 200 : 503).json(payload);
  };

  return { live, ready };
}
