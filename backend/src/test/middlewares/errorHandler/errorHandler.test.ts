import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import { createErrorHandler } from '../../../middlewares/errorHandler.js';

describe('errorHandler middleware', () => {
  it('formats AppError into structured ApiErrorResponse JSON with statusCode and meta', async () => {
    const app = express();
    app.use(express.json());
    app.post('/domain-error', function throwDomainError(_req: Request, _res: Response, next: NextFunction) {
      next(
        new AppError('RATE_LIMIT_EXCEEDED', 429, 'Too many requests', {
          retryAfterSeconds: 3600,
        }),
      );
    });
    app.use(createErrorHandler());

    const response = await request(app).post('/domain-error').send({ secret: 'should-not-leak' });

    expect(response.status).toBe(429);
    expect(response.body).toEqual({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests',
      meta: { retryAfterSeconds: 3600 },
    });
  });

  it('masks unknown exceptions as 500 INTERNAL_ERROR without logging request body or PII', async () => {
    const onError = vi.fn<(message: string) => void>();
    const sensitiveEmail = 'private-user@example.com';
    const sensitiveCv = 'CONFIDENTIAL CV TEXT CONTENT';

    const app = express();
    app.use(express.json());
    app.post('/unexpected-crash', function throwUnexpected(_req: Request, _res: Response) {
      throw new Error('Database socket exploded');
    });
    app.use(createErrorHandler(onError));

    const response = await request(app)
      .post('/unexpected-crash')
      .send({ email: sensitiveEmail, cvText: sensitiveCv });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
    expect(onError).toHaveBeenCalledTimes(1);
    const logged = onError.mock.calls[0]?.[0] ?? '';
    expect(logged).toContain('POST /unexpected-crash');
    expect(logged).toContain('Database socket exploded');
    expect(logged).not.toContain(sensitiveEmail);
    expect(logged).not.toContain(sensitiveCv);
  });
});
