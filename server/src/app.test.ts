import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app';
import { createLogger } from './lib/logger';

const logger = createLogger('silent');

function appWithDatabaseReady(isDatabaseReady: boolean) {
  return createApp({
    logger,
    corsOrigins: ['*'],
    isDatabaseReady: () => isDatabaseReady,
  });
}

describe('application foundation', () => {
  it('reports liveness without requiring the database', async () => {
    const response = await request(appWithDatabaseReady(false)).get('/health/live');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'smartcook-api',
    });
    expect(typeof response.body.uptimeSeconds).toBe('number');
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('reports readiness when MongoDB is connected', async () => {
    const response = await request(appWithDatabaseReady(true)).get('/health/ready');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ready',
      checks: { database: 'up' },
    });
  });

  it('reports not ready when MongoDB is unavailable', async () => {
    const response = await request(appWithDatabaseReady(false)).get('/health/ready');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'not_ready',
      checks: { database: 'down' },
    });
  });

  it('exposes health aliases under the API version prefix', async () => {
    const response = await request(appWithDatabaseReady(true)).get('/api/v1/health/ready');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ready');
  });

  it('returns a consistent JSON envelope for unknown routes', async () => {
    const response = await request(appWithDatabaseReady(true)).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(response.body.error.requestId).toBeTruthy();
  });

  it('sets permissive CORS for development origins', async () => {
    const response = await request(appWithDatabaseReady(true))
      .get('/health/live')
      .set('Origin', 'https://preview.example.com');

    expect(response.headers['access-control-allow-origin']).toBe('*');
  });
});
