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

export const testSocietyConfig = {
  invitationTtlSeconds: 3_600,
  invitationTokenPepper: 'test-invitation-token-pepper-value-with-enough-length',
  bootstrapToken: 'test-bootstrap-token-value-with-enough-length-0123456789',
} as const;

export function buildTestApp(
  configOverrides: Partial<AuthConfig> = {},
  rateLimitOverrides: Partial<TestRateLimits> = {},
  societyOptions: { exposeDevelopmentTokens?: boolean } = {},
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
    society: {
      config: testSocietyConfig,
      rateLimits: { windowMs: 60_000, inviteMax: 1000 },
      exposeDevelopmentTokens: societyOptions.exposeDevelopmentTokens ?? true,
    },
  });
}
