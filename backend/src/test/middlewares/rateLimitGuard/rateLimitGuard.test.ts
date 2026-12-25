import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import { createErrorHandler } from '../../../middlewares/errorHandler.js';
import { createRateLimitGuard } from '../../../middlewares/rateLimitGuard.js';
import type { RedisRateLimiter } from '../../../models/security.js';

describe('rateLimitGuard middleware', () => {
  it('blocks with 429 RATE_LIMIT_EXCEEDED using proxy-forwarded IP before upload middleware runs', async () => {
    const checkLimit = vi
      .fn<RedisRateLimiter['checkLimit']>()
      .mockRejectedValue(new AppError('RATE_LIMIT_EXCEEDED', 429, 'Too many analyses today'));
    const multerSpy = vi.fn((_req: Request, res: Response) => {
      res.status(202).json({ reached: true });
    });

    const app = express();
    app.set('trust proxy', 1);
    app.post(
      '/analyze',
      createRateLimitGuard({ checkLimit, increment: vi.fn() }),
      function uploadHandler(req: Request, res: Response) {
        multerSpy(req, res);
      },
    );
    app.use(createErrorHandler());

    const response = await request(app)
      .post('/analyze')
      .set('X-Forwarded-For', '192.0.2.55');

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(checkLimit).toHaveBeenCalledWith('192.0.2.55');
    expect(multerSpy).not.toHaveBeenCalled();
  });

  it('allows request through when under the rate limit', async () => {
    const checkLimit = vi.fn<RedisRateLimiter['checkLimit']>().mockResolvedValue(undefined);
    const multerSpy = vi.fn((_req: Request, res: Response) => {
      res.status(202).json({ reached: true });
    });

    const app = express();
    app.set('trust proxy', 1);
    app.post(
      '/analyze',
      createRateLimitGuard({ checkLimit, increment: vi.fn() }),
      function uploadHandler(req: Request, res: Response) {
        multerSpy(req, res);
      },
    );
    app.use(createErrorHandler());

    const response = await request(app)
      .post('/analyze')
      .set('X-Forwarded-For', '192.0.2.56');

    expect(response.status).toBe(202);
    expect(checkLimit).toHaveBeenCalledWith('192.0.2.56');
    expect(multerSpy).toHaveBeenCalledTimes(1);
  });
});
