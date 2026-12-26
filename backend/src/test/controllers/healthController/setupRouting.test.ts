import { ErrorCode, HealthStatus, ServiceHealthState } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

const { checkPostgresHealthMock, pingRedisUrlMock, redisStoreMock } = vi.hoisted(() => ({
  checkPostgresHealthMock: vi.fn<() => Promise<boolean>>(),
  pingRedisUrlMock: vi.fn<() => Promise<boolean>>(),
  redisStoreMock: {
    get: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    incr: vi.fn<() => Promise<number>>().mockResolvedValue(1),
    expire: vi.fn<() => Promise<number>>().mockResolvedValue(1),
  },
}));

vi.mock('../../../db/healthCheck.js', () => ({
  checkPostgresHealth: checkPostgresHealthMock,
  closePgPool: vi.fn(),
  getSharedPgPool: vi.fn(),
}));

vi.mock('../../../core/redisHealth.js', () => ({
  pingRedisUrl: pingRedisUrlMock,
}));

vi.mock('../../../core/redisClient.js', () => ({
  getRedisClient: () => redisStoreMock,
  closeRedisClient: vi.fn(),
}));

import setupHealthRouting from '../../../controllers/healthController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

function createHealthTestApp() {
  const app = express();
  const router = Router();
  setupHealthRouting(router);
  app.use('/api/v1', router);
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  redisStoreMock.incr.mockResolvedValue(1);
});

describe('healthController.setupRouting', () => {
  it('returns 200 ok with no-store headers when both PostgreSQL and Redis probes succeed', async () => {
    checkPostgresHealthMock.mockResolvedValueOnce(true);
    pingRedisUrlMock.mockResolvedValueOnce(true);

    const response = await request(createHealthTestApp()).get('/api/v1/health');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toEqual({
      status: HealthStatus.OK,
      postgres: ServiceHealthState.UP,
      redis: ServiceHealthState.UP,
    });
  });

  it('returns 503 degraded when PostgreSQL rejects or Redis returns false', async () => {
    checkPostgresHealthMock.mockRejectedValueOnce(new Error('Connection refused'));
    pingRedisUrlMock.mockResolvedValueOnce(true);
    const pgDownRes = await request(createHealthTestApp()).get('/api/v1/health');

    expect(pgDownRes.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(pgDownRes.body).toEqual({
      status: HealthStatus.DEGRADED,
      postgres: ServiceHealthState.DOWN,
      redis: ServiceHealthState.UP,
    });

    checkPostgresHealthMock.mockResolvedValueOnce(true);
    pingRedisUrlMock.mockResolvedValueOnce(false);
    const redisDownRes = await request(createHealthTestApp()).get('/api/v1/health');

    expect(redisDownRes.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(redisDownRes.body).toEqual({
      status: HealthStatus.DEGRADED,
      postgres: ServiceHealthState.UP,
      redis: ServiceHealthState.DOWN,
    });
  });

  it('throttles health floods with 429 RATE_LIMIT_EXCEEDED without probing DB/Redis', async () => {
    redisStoreMock.incr.mockResolvedValueOnce(61);

    const response = await request(createHealthTestApp()).get('/api/v1/health');

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(checkPostgresHealthMock).not.toHaveBeenCalled();
    expect(pingRedisUrlMock).not.toHaveBeenCalled();
  });
});
