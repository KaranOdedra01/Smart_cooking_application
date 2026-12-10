import type { ErrorRequestHandler, RequestHandler } from 'express';

import { HttpError } from '../lib/http-error';
import type { AppLogger } from '../lib/logger';

interface RequestWithId {
  id?: string;
  method?: string;
  originalUrl?: string;
}

export function createNotFoundHandler(): RequestHandler {
  return (req, _res, next) => {
    next(new HttpError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found`));
  };
}

export function createErrorHandler(logger: AppLogger): ErrorRequestHandler {
  return (error, req, res, _next) => {
    const request = req as RequestWithId;
    const isHttpError = error instanceof HttpError;
    const statusCode = isHttpError ? error.statusCode : 500;
    const code = isHttpError ? error.code : 'INTERNAL_SERVER_ERROR';
    const message =
      isHttpError && error.message
        ? error.message
        : statusCode >= 500
          ? 'Internal server error'
          : 'Request failed';

    logger.error(
      {
        err: error,
        requestId: request.id,
        method: request.method,
        path: request.originalUrl,
        statusCode,
        code,
      },
      'request failed',
    );

    res.status(statusCode).json({
      error: {
        code,
        message,
        ...(isHttpError && error.details !== undefined ? { details: error.details } : {}),
        ...(request.id ? { requestId: request.id } : {}),
      },
    });
  };
}
