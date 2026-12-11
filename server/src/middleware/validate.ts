import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { HttpError } from '../lib/http-error';

export function validateBody<Output>(schema: ZodType<Output>): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(
        new HttpError(400, 'VALIDATION_ERROR', 'Request body is invalid', {
          issues: result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
            code: issue.code,
          })),
        }),
      );
      return;
    }

    request.body = result.data;
    next();
  };
}
