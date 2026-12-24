import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../../../db/healthCheck.js', () => ({
  checkPostgresHealth: vi.fn().mockResolvedValue(true),
  closePgPool: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../core/redisHealth.js', () => ({
  pingRedisUrl: vi.fn().mockResolvedValue(true),
}));

import { createApp } from '../../../app.js';

describe('createApp', () => {
  it('allows whitelisted CORS origins, sets security headers, and serves /api/v1/health', async () => {
    const app = createApp({
      allowedOrigins: ['http://localhost:3000', 'https://rentgencv.pl'],
    });

    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      postgres: 'up',
      redis: 'up',
    });
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('rejects requests from origins not present in ALLOWED_ORIGINS', async () => {
    const app = createApp({
      allowedOrigins: ['http://localhost:3000'],
    });

    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://malicious.example.com');

    expect(response.status).toBe(403);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('configures trust proxy = 1 for forwarded client IP detection', () => {
    const app = createApp({
      allowedOrigins: ['http://localhost:3000'],
    });

    expect(app.get('trust proxy')).toBe(1);
  });
});
