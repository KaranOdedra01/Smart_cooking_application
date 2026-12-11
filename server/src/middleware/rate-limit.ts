import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';

export interface AuthRateLimitOptions {
  windowMs: number;
  loginMax: number;
  registerMax: number;
}

interface RequestWithId {
  id?: string;
}

function createLimiter(windowMs: number, limit: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (request, response) => {
      const requestId = (request as RequestWithId).id;
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
          ...(requestId ? { requestId } : {}),
        },
      });
    },
  });
}

export function createAuthRateLimiters(options: AuthRateLimitOptions): {
  login: RequestHandler;
  register: RequestHandler;
} {
  return {
    login: createLimiter(options.windowMs, options.loginMax),
    register: createLimiter(options.windowMs, options.registerMax),
  };
}

export interface SocietyRateLimitOptions {
  windowMs: number;
  inviteMax: number;
}

export function createSocietyRateLimiters(options: SocietyRateLimitOptions): {
  invite: RequestHandler;
} {
  return {
    invite: createLimiter(options.windowMs, options.inviteMax),
  };
}
