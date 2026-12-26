import { ErrorCode, HealthStatus, ServiceHealthState } from '@shared/enums';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

vi.mock('../../../db/healthCheck.js', () => ({
  checkPostgresHealth: vi.fn().mockResolvedValue(true),
  closePgPool: vi.fn().mockResolvedValue(undefined),
  getSharedPgPool: vi.fn(),
}));

vi.mock('../../../core/redisHealth.js', () => ({
  pingRedisUrl: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../../core/redisClient.js', () => ({
  getRedisClient: () => ({
    get: vi.fn().mockResolvedValue(null),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  }),
  closeRedisClient: vi.fn(),
}));

import { createApp } from '../../../app.js';

describe('createApp', () => {
  it('allows whitelisted CORS origins, sets security headers, and serves /api/v1/health', async () => {
    const app = createApp({ allowedOrigins: ['http://localhost:3000', 'https://rentgencv.pl'] });

    const response = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body).toEqual({
      status: HealthStatus.OK,
      postgres: ServiceHealthState.UP,
      redis: ServiceHealthState.UP,
    });
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
  });

  it('rejects requests from origins not present in ALLOWED_ORIGINS', async () => {
    const app = createApp({ allowedOrigins: ['http://localhost:3000'] });

    const response = await request(app).get('/api/v1/health').set('Origin', 'https://malicious.example.com');

    expect(response.status).toBe(HttpStatus.FORBIDDEN);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.body.code).toBe(ErrorCode.VALIDATION_ERROR);
  });

  it('configures trust proxy = 1 for forwarded client IP detection', () => {
    const app = createApp({ allowedOrigins: ['http://localhost:3000'] });
    expect(app.get('trust proxy')).toBe(1);
  });
});
