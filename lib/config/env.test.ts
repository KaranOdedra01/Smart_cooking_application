import { describe, expect, it } from 'vitest';

import { normalizeApiBaseUrl } from './env';

describe('normalizeApiBaseUrl', () => {
  it('accepts an HTTPS URL and strips trailing slashes', () => {
    expect(normalizeApiBaseUrl('https://api.example.com/api/v1/')).toEqual({
      baseUrl: 'https://api.example.com/api/v1',
      isConfigured: true,
      error: null,
    });
  });

  it('accepts a local development URL', () => {
    expect(normalizeApiBaseUrl('http://10.0.2.2:4001/api/v1')).toEqual({
      baseUrl: 'http://10.0.2.2:4001/api/v1',
      isConfigured: true,
      error: null,
    });
  });

  it('reports a clear error when the value is missing', () => {
    const result = normalizeApiBaseUrl(undefined);

    expect(result.isConfigured).toBe(false);
    expect(result.baseUrl).toBeNull();
    expect(result.error).toContain('EXPO_PUBLIC_API_URL');
  });

  it('rejects relative and non-http URLs', () => {
    expect(normalizeApiBaseUrl('/api/v1').isConfigured).toBe(false);
    expect(normalizeApiBaseUrl('ftp://example.com').isConfigured).toBe(false);
  });
});
