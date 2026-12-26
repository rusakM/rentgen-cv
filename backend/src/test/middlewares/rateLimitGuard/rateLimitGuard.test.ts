import { ErrorCode } from '@shared/enums';
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { AppError } from '../../../core/errors.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import { createRateLimitGuard } from '../../../middlewares/rateLimitGuard.js';
import type { RedisRateLimiter } from '../../../models/security.js';

function sendReached(_req: Request, res: Response): void {
  res.status(HttpStatus.ACCEPTED).json({ reached: true });
}

describe('rateLimitGuard middleware', () => {
  it('blocks with 429 RATE_LIMIT_EXCEEDED using proxy-forwarded IP before upload middleware runs', async () => {
    const checkLimit = vi.fn<RedisRateLimiter['checkLimit']>().mockRejectedValue(
      new AppError(ErrorCode.RATE_LIMIT_EXCEEDED, HttpStatus.TOO_MANY_REQUESTS, 'Too many analyses today'),
    );
    const multerSpy = vi.fn(sendReached);

    const app = express();
    app.set('trust proxy', 1);
    app.post('/analyze', createRateLimitGuard({ checkLimit, increment: vi.fn(), consumeLimit: vi.fn() }), multerSpy);
    app.use(errorHandler);

    const response = await request(app).post('/analyze').set('X-Forwarded-For', '192.0.2.55');

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(checkLimit).toHaveBeenCalledWith('192.0.2.55');
    expect(multerSpy).not.toHaveBeenCalled();
  });

  it('allows request through when under the rate limit', async () => {
    const checkLimit = vi.fn<RedisRateLimiter['checkLimit']>().mockResolvedValue(undefined);
    const multerSpy = vi.fn(sendReached);

    const app = express();
    app.set('trust proxy', 1);
    app.post('/analyze', createRateLimitGuard({ checkLimit, increment: vi.fn(), consumeLimit: vi.fn() }), multerSpy);
    app.use(errorHandler);

    const response = await request(app).post('/analyze').set('X-Forwarded-For', '192.0.2.56');

    expect(response.status).toBe(HttpStatus.ACCEPTED);
    expect(checkLimit).toHaveBeenCalledWith('192.0.2.56');
    expect(multerSpy).toHaveBeenCalledTimes(1);
  });

  it('fails closed (500 INTERNAL_ERROR) when Redis throws an infrastructure error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const checkLimit = vi.fn<RedisRateLimiter['checkLimit']>().mockRejectedValue(new Error('Redis ECONNREFUSED'));
    const multerSpy = vi.fn(sendReached);

    const app = express();
    app.post('/analyze', createRateLimitGuard({ checkLimit, increment: vi.fn(), consumeLimit: vi.fn() }), multerSpy);
    app.use(errorHandler);

    const response = await request(app).post('/analyze');

    expect(response.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.body.code).toBe(ErrorCode.INTERNAL_ERROR);
    expect(multerSpy).not.toHaveBeenCalled();
  });
});
