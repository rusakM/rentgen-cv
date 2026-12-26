import { ErrorCode } from '@shared/enums';
import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { AppError } from '../../../core/errors.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function throwDomainError(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(ErrorCode.RATE_LIMIT_EXCEEDED, HttpStatus.TOO_MANY_REQUESTS, 'Too many requests', { retryAfterSeconds: 3600 }));
}

function throwUnexpectedCrash(): void {
  throw new Error('Database socket exploded');
}

describe('errorHandler middleware', () => {
  it('formats AppError into structured ApiErrorResponse JSON with statusCode and meta', async () => {
    const app = express();
    app.use(express.json());
    app.post('/domain-error', throwDomainError);
    app.use(errorHandler);

    const response = await request(app).post('/domain-error').send({ secret: 'should-not-leak' });

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body).toEqual({
      code: ErrorCode.RATE_LIMIT_EXCEEDED,
      message: 'Too many requests',
      meta: { retryAfterSeconds: 3600 },
    });
  });

  it('masks malformed JSON body errors as 400 VALIDATION_ERROR', async () => {
    const app = express();
    app.use(express.json());
    app.post('/json-test', (_req: Request, res: Response) => {
      res.status(HttpStatus.OK).json({ ok: true });
    });
    app.use(errorHandler);

    const response = await request(app).post('/json-test').set('Content-Type', 'application/json').send('{invalid-json');

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe(ErrorCode.VALIDATION_ERROR);
  });

  it('masks unknown exceptions as 500 INTERNAL_ERROR without logging request body or PII', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sensitiveEmail = 'private-user@example.com';
    const sensitiveCv = 'CONFIDENTIAL CV TEXT CONTENT';

    const app = express();
    app.use(express.json());
    app.post('/unexpected-crash', throwUnexpectedCrash);
    app.use(errorHandler);

    const response = await request(app).post('/unexpected-crash').send({ email: sensitiveEmail, cvText: sensitiveCv });

    expect(response.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.body).toEqual({
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Internal server error',
    });
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    const logged = String(consoleSpy.mock.calls[0]?.[0] ?? '');
    expect(logged).toContain('POST /unexpected-crash');
    expect(logged).not.toContain(sensitiveEmail);
    expect(logged).not.toContain(sensitiveCv);
  });
});
