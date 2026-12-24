import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import setupHealthRouting from '../../../controllers/healthController.js';

describe('healthController.setupRouting', () => {
  it('returns 200 ok when both PostgreSQL and Redis probes succeed', async () => {
    const app = express();
    const router = Router();
    setupHealthRouting(router, {
      checkPostgres: vi.fn().mockResolvedValue(true),
      checkRedis: vi.fn().mockResolvedValue(true),
    });
    app.use('/api/v1', router);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      postgres: 'up',
      redis: 'up',
    });
  });

  it('returns 503 degraded when PostgreSQL rejects', async () => {
    const app = express();
    const router = Router();
    setupHealthRouting(router, {
      checkPostgres: vi.fn().mockRejectedValue(new Error('Connection refused')),
      checkRedis: vi.fn().mockResolvedValue(true),
    });
    app.use('/api/v1', router);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'degraded',
      postgres: 'down',
      redis: 'up',
    });
  });

  it('returns 503 degraded when Redis returns false', async () => {
    const app = express();
    const router = Router();
    setupHealthRouting(router, {
      checkPostgres: vi.fn().mockResolvedValue(true),
      checkRedis: vi.fn().mockResolvedValue(false),
    });
    app.use('/api/v1', router);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'degraded',
      postgres: 'up',
      redis: 'down',
    });
  });
});
