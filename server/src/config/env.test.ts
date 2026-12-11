import { describe, expect, it } from 'vitest';

import { parseEnvironment } from './env';

const validEnvironment = {
  NODE_ENV: 'test',
  PORT: '4001',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/smartcook?replicaSet=rs0',
  CORS_ORIGINS: 'http://one.test, http://two.test',
  LOG_LEVEL: 'silent',
  AUTH_ACCESS_TOKEN_SECRET: 'test-only-access-token-secret-0123456789abcdef',
  AUTH_REFRESH_TOKEN_PEPPER: 'test-only-refresh-token-pepper-0123456789abcdef',
} satisfies NodeJS.ProcessEnv;

describe('environment validation', () => {
  it('parses a valid environment and normalises CORS origins', () => {
    const environment = parseEnvironment(validEnvironment);

    expect(environment.PORT).toBe(4001);
    expect(environment.CORS_ORIGINS).toEqual(['http://one.test', 'http://two.test']);
    expect(environment.NODE_ENV).toBe('test');
  });

  it('defaults optional values', () => {
    const environment = parseEnvironment({
      MONGODB_URI: validEnvironment.MONGODB_URI,
      AUTH_ACCESS_TOKEN_SECRET: validEnvironment.AUTH_ACCESS_TOKEN_SECRET,
      AUTH_REFRESH_TOKEN_PEPPER: validEnvironment.AUTH_REFRESH_TOKEN_PEPPER,
    });

    expect(environment.NODE_ENV).toBe('development');
    expect(environment.PORT).toBe(4001);
    expect(environment.CORS_ORIGINS).toEqual(['*']);
    expect(environment.LOG_LEVEL).toBe('info');
    expect(environment.AUTH_ACCESS_TOKEN_TTL_SECONDS).toBe(900);
    expect(environment.AUTH_REFRESH_TOKEN_TTL_SECONDS).toBe(2_592_000);
    expect(environment.AUTH_LOGIN_RATE_LIMIT_MAX).toBe(10);
  });

  it('requires strong authentication secrets', () => {
    expect(() =>
      parseEnvironment({
        ...validEnvironment,
        AUTH_ACCESS_TOKEN_SECRET: 'too-short',
      }),
    ).toThrow(/AUTH_ACCESS_TOKEN_SECRET/);

    expect(() =>
      parseEnvironment({
        ...validEnvironment,
        AUTH_REFRESH_TOKEN_PEPPER: undefined,
      }),
    ).toThrow(/AUTH_REFRESH_TOKEN_PEPPER/);
  });

  it('rejects unsafe authentication lifetimes', () => {
    expect(() =>
      parseEnvironment({ ...validEnvironment, AUTH_ACCESS_TOKEN_TTL_SECONDS: '30' }),
    ).toThrow(/AUTH_ACCESS_TOKEN_TTL_SECONDS/);

    expect(() =>
      parseEnvironment({ ...validEnvironment, AUTH_REFRESH_TOKEN_TTL_SECONDS: '999999999' }),
    ).toThrow(/AUTH_REFRESH_TOKEN_TTL_SECONDS/);
  });

  it('fails clearly when MONGODB_URI is missing', () => {
    expect(() => parseEnvironment({ NODE_ENV: 'test' })).toThrow(/MONGODB_URI/);
  });

  it('rejects malformed MongoDB URIs', () => {
    expect(() =>
      parseEnvironment({ ...validEnvironment, MONGODB_URI: 'postgres://localhost/db' }),
    ).toThrow(/mongodb:\/\//);
  });

  it('rejects invalid ports', () => {
    expect(() => parseEnvironment({ ...validEnvironment, PORT: '70000' })).toThrow(/PORT/);
    expect(() => parseEnvironment({ ...validEnvironment, PORT: 'not-a-number' })).toThrow(/PORT/);
  });

  it('rejects local MongoDB URIs in production', () => {
    expect(() => parseEnvironment({ ...validEnvironment, NODE_ENV: 'production' })).toThrow(
      /must not point to localhost in production/,
    );
  });

  it('requires at least one CORS origin', () => {
    expect(() => parseEnvironment({ ...validEnvironment, CORS_ORIGINS: ' , ' })).toThrow(
      /CORS_ORIGINS/,
    );
  });
});
