import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Turnstile } from '../core/env.js';
import { AppError } from '../core/errors.js';
import type { TurnstileGuardOptions } from '../models/security.js';

const TURNSTILE_HEADER = 'x-turnstile-token';
const DEFAULT_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_TIMEOUT_MS = 5000;

function isSuccessfulVerifyPayload(payload: unknown): boolean {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'success' in payload &&
    (payload as { success?: unknown }).success === true
  );
}

/**
 * Express middleware verifying `X-Turnstile-Token` with Cloudflare Siteverify
 * before Multer buffers any PDF payload into RAM.
 */
export function createTurnstileGuard(options: TurnstileGuardOptions = {}): RequestHandler {
  const secretKey = options.secretKey ?? Turnstile.SECRET_KEY;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const verifyUrl = options.verifyUrl ?? DEFAULT_VERIFY_URL;

  return async function turnstileGuard(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    void res;
    const rawToken = req.header(TURNSTILE_HEADER);
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';

    if (!token || !secretKey) {
      next(new AppError('TURNSTILE_FAILED', 403, 'Turnstile verification failed'));
      return;
    }

    const body = new URLSearchParams({
      secret: secretKey,
      response: token,
    });
    if (req.ip) {
      body.set('remoteip', req.ip);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(verifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: controller.signal,
      });

      if (!response.ok) {
        next(new AppError('TURNSTILE_FAILED', 403, 'Turnstile verification failed'));
        return;
      }

      const payload: unknown = await response.json();
      if (!isSuccessfulVerifyPayload(payload)) {
        next(new AppError('TURNSTILE_FAILED', 403, 'Turnstile verification failed'));
        return;
      }

      next();
    } catch {
      next(new AppError('TURNSTILE_FAILED', 403, 'Turnstile verification failed'));
    } finally {
      clearTimeout(timer);
    }
  };
}
