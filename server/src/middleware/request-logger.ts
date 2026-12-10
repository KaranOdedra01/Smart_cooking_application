import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';
import pinoHttp from 'pino-http';

import type { AppLogger } from '../lib/logger';

export function createRequestLogger(logger: AppLogger): RequestHandler {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const header = req.headers['x-request-id'];
      const requestId = typeof header === 'string' && header.length > 0 ? header : randomUUID();
      res.setHeader('x-request-id', requestId);
      return requestId;
    },
    autoLogging: {
      ignore: (req) =>
        Boolean(req.url?.startsWith('/health/') || req.url?.startsWith('/api/v1/health/')),
    },
    customLogLevel: (req, res, error) => {
      const isHealthProbe =
        req.url?.startsWith('/health/') || req.url?.startsWith('/api/v1/health/');
      if (error && !isHealthProbe) {
        return 'error';
      }
      if (res.statusCode >= 500) {
        return isHealthProbe ? 'warn' : 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return 'info';
    },
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
        };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }) as unknown as RequestHandler;
}
