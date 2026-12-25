import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import { createErrorHandler } from '../../../middlewares/errorHandler.js';
import { createRateLimitGuard } from '../../../middlewares/rateLimitGuard.js';
import { createTurnstileGuard } from '../../../middlewares/turnstileGuard.js';
import type { FetchFn } from '../../../models/security.js';

describe('turnstileGuard middleware', () => {
  it('returns 403 TURNSTILE_FAILED without calling fetch or Multer when X-Turnstile-Token header is missing', async () => {
    const fetchMock = vi.fn<FetchFn>();
    const multerSpy = vi.fn((_req: Request, res: Response) => {
      res.status(202).json({ reached: true });
    });

    const app = express();
    app.post(
      '/analyze',
      createTurnstileGuard({ secretKey: 'test-secret', fetchFn: fetchMock }),
      function uploadHandler(req: Request, res: Response) {
        multerSpy(req, res);
      },
    );
    app.use(createErrorHandler());

    const response = await request(app).post('/analyze');

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('TURNSTILE_FAILED');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(multerSpy).not.toHaveBeenCalled();
  });

  it('returns 403 TURNSTILE_FAILED before Multer when Cloudflare verification rejects or errors', async () => {
    const rejectedFetch = vi.fn<FetchFn>().mockResolvedValue(
      new Response(JSON.stringify({ success: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const failedNetworkFetch = vi.fn<FetchFn>().mockRejectedValue(new Error('Network down'));

    for (const fetchFn of [rejectedFetch, failedNetworkFetch]) {
      const multerSpy = vi.fn((_req: Request, res: Response) => {
        res.status(202).json({ reached: true });
      });

      const app = express();
      app.post(
        '/analyze',
        createTurnstileGuard({ secretKey: 'test-secret', fetchFn }),
        function uploadHandler(req: Request, res: Response) {
          multerSpy(req, res);
        },
      );
      app.use(createErrorHandler());

      const response = await request(app)
        .post('/analyze')
        .set('X-Turnstile-Token', 'bad-token');

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('TURNSTILE_FAILED');
      expect(multerSpy).not.toHaveBeenCalled();
    }
  });

  it('verifies token against Cloudflare Siteverify API and passes control to Multer on success', async () => {
    const fetchMock = vi.fn<FetchFn>().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const multerSpy = vi.fn((_req: Request, res: Response) => {
      res.status(202).json({ reached: true });
    });

    const app = express();
    app.set('trust proxy', 1);
    app.post(
      '/analyze',
      createTurnstileGuard({ secretKey: 'test-secret', fetchFn: fetchMock }),
      function uploadHandler(req: Request, res: Response) {
        multerSpy(req, res);
      },
    );
    app.use(createErrorHandler());

    const response = await request(app)
      .post('/analyze')
      .set('X-Forwarded-For', '198.51.100.77')
      .set('X-Turnstile-Token', 'valid-token-123');

    expect(response.status).toBe(202);
    expect(multerSpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(init?.method).toBe('POST');
    const body = new URLSearchParams(String(init?.body ?? ''));
    expect(body.get('secret')).toBe('test-secret');
    expect(body.get('response')).toBe('valid-token-123');
    expect(body.get('remoteip')).toBe('198.51.100.77');
  });

  it('runs rateLimitGuard before TurnstileGuard and Multer when IP limit >= 3', async () => {
    const fetchMock = vi.fn<FetchFn>();
    const multerSpy = vi.fn((_req: Request, res: Response) => {
      res.status(202).json({ reached: true });
    });

    const app = express();
    app.post(
      '/analyze',
      createRateLimitGuard({
        checkLimit: vi.fn().mockRejectedValue(new AppError('RATE_LIMIT_EXCEEDED', 429, 'Blocked')),
        increment: vi.fn(),
      }),
      createTurnstileGuard({ secretKey: 'test-secret', fetchFn: fetchMock }),
      function uploadHandler(req: Request, res: Response) {
        multerSpy(req, res);
      },
    );
    app.use(createErrorHandler());

    const response = await request(app)
      .post('/analyze')
      .set('X-Turnstile-Token', 'valid-token-123');

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(multerSpy).not.toHaveBeenCalled();
  });
});
