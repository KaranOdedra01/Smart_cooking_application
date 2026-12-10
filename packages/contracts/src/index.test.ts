import { describe, expect, it } from 'vitest';

import {
  API_PREFIX,
  type ApiError,
  type HealthStatus,
  SERVICE_NAME,
  apiErrorSchema,
  healthStatusSchema,
  isApiError,
  roleSchema,
} from './index';

describe('contracts', () => {
  it('accepts the three platform roles only', () => {
    expect(roleSchema.parse('resident')).toBe('resident');
    expect(roleSchema.parse('cook')).toBe('cook');
    expect(roleSchema.parse('admin')).toBe('admin');
    expect(roleSchema.safeParse('owner').success).toBe(false);
  });

  it('validates health payloads', () => {
    const payload: HealthStatus = {
      status: 'ready',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
      checks: { database: 'up' },
    };

    expect(healthStatusSchema.parse(payload)).toEqual(payload);
  });

  it('validates the shared API error envelope', () => {
    const error: ApiError = {
      error: { code: 'NOT_FOUND', message: 'Route not found', requestId: 'req-1' },
    };

    expect(apiErrorSchema.parse(error)).toEqual(error);
    expect(isApiError(error)).toBe(true);
    expect(isApiError({ message: 'missing envelope' })).toBe(false);
  });

  it('exposes a versioned prefix', () => {
    expect(API_PREFIX).toBe('/api/v1');
  });
});
