import { ErrorCode } from '@shared/enums';
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import { createTurnstileGuard } from '../../../middlewares/turnstileGuard.js';
import type { FetchFn } from '../../../models/security.js';

function sendReached(_req: Request, res: Response): void {
  res.status(HttpStatus.ACCEPTED).json({ reached: true });
}

describe('turnstileGuard middleware', () => {
  it('returns 403 TURNSTILE_FAILED without calling fetch or Multer when X-Turnstile-Token header is missing', async () => {
    const fetchMock = vi.fn<FetchFn>();
    const multerSpy = vi.fn(sendReached);

    const app = express();
    app.post('/analyze', createTurnstileGuard({ secretKey: 'test-secret', fetchFn: fetchMock }), multerSpy);
    app.use(errorHandler);

    const response = await request(app).post('/analyze');

    expect(response.status).toBe(HttpStatus.FORBIDDEN);
    expect(response.body.code).toBe(ErrorCode.TURNSTILE_FAILED);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(multerSpy).not.toHaveBeenCalled();
  });

  it('returns 403 TURNSTILE_FAILED before Multer when Cloudflare verification rejects or errors', async () => {
    const rejectedFetch = vi.fn<FetchFn>().mockResolvedValue(
      new Response(JSON.stringify({ success: false }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    const failedNetworkFetch = vi.fn<FetchFn>().mockRejectedValue(new Error('Network down'));

    for (const fetchFn of [rejectedFetch, failedNetworkFetch]) {
      const multerSpy = vi.fn(sendReached);
      const app = express();
      app.post('/analyze', createTurnstileGuard({ secretKey: 'test-secret', fetchFn }), multerSpy);
      app.use(errorHandler);

      const response = await request(app).post('/analyze').set('X-Turnstile-Token', 'bad-token');

      expect(response.status).toBe(HttpStatus.FORBIDDEN);
      expect(response.body.code).toBe(ErrorCode.TURNSTILE_FAILED);
      expect(multerSpy).not.toHaveBeenCalled();
    }
  });

  it('verifies token against Cloudflare Siteverify API and passes control to Multer on success', async () => {
    const fetchMock = vi.fn<FetchFn>().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    const multerSpy = vi.fn(sendReached);

    const app = express();
    app.set('trust proxy', 1);
    app.post('/analyze', createTurnstileGuard({ secretKey: 'test-secret', fetchFn: fetchMock }), multerSpy);
    app.use(errorHandler);

    const response = await request(app)
      .post('/analyze')
      .set('X-Forwarded-For', '198.51.100.77')
      .set('X-Turnstile-Token', 'valid-token-123');

    expect(response.status).toBe(HttpStatus.ACCEPTED);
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
});
