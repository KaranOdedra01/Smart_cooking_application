import type { Express } from 'express';

import type { AuthConfig } from '../auth/types';
import { createApp } from '../app';
import { createLogger } from '../lib/logger';

export const testAuthConfig: AuthConfig = {
  accessTokenSecret: 'test-access-token-secret-value-with-enough-length',
  refreshTokenPepper: 'test-refresh-token-pepper-value-with-enough-length',
  issuer: 'smartcook-api-test',
  audience: 'smartcook-mobile-test',
  accessTokenTtlSeconds: 900,
  refreshTokenTtlSeconds: 2_592_000,
};

export interface TestRateLimits {
  windowMs: number;
  loginMax: number;
  registerMax: number;
}

export function buildTestApp(
  configOverrides: Partial<AuthConfig> = {},
  rateLimitOverrides: Partial<TestRateLimits> = {},
): Express {
  return createApp({
    logger: createLogger('silent'),
    corsOrigins: ['*'],
    isDatabaseReady: () => true,
    auth: {
      config: { ...testAuthConfig, ...configOverrides },
      rateLimits: {
        windowMs: 60_000,
        loginMax: 1000,
        registerMax: 1000,
        ...rateLimitOverrides,
      },
    },
  });
}
