import { ErrorCode } from '@shared/enums';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Turnstile } from '../core/env.js';
import { HttpStatus, SecurityHeader } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import type { TurnstileGuardOptions } from '../models/security.js';

const DEFAULT_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_TIMEOUT_MS = 5000;

function isSuccessfulVerifyPayload(payload: unknown): boolean {
  return typeof payload === 'object' && payload !== null && 'success' in payload && (payload as { success?: unknown }).success === true;
}

/** Verifies `X-Turnstile-Token` with Cloudflare Siteverify prior to Multer file buffering. */
export async function executeTurnstileCheck(options: TurnstileGuardOptions, req: Request, next: NextFunction): Promise<void> {
  const secretKey = options.secretKey ?? Turnstile.SECRET_KEY;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const verifyUrl = options.verifyUrl ?? DEFAULT_VERIFY_URL;
  const rawToken = req.header(SecurityHeader.TURNSTILE_TOKEN);
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';

  if (!token || !secretKey) {
    return next(new AppError(ErrorCode.TURNSTILE_FAILED, HttpStatus.FORBIDDEN, 'Turnstile verification failed'));
  }

  const body = new URLSearchParams({ secret: secretKey, response: token });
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
      return next(new AppError(ErrorCode.TURNSTILE_FAILED, HttpStatus.FORBIDDEN, 'Turnstile verification failed'));
    }

    const payload: unknown = await response.json();
    if (!isSuccessfulVerifyPayload(payload)) {
      return next(new AppError(ErrorCode.TURNSTILE_FAILED, HttpStatus.FORBIDDEN, 'Turnstile verification failed'));
    }

    next();
  } catch {
    next(new AppError(ErrorCode.TURNSTILE_FAILED, HttpStatus.FORBIDDEN, 'Turnstile verification failed'));
  } finally {
    clearTimeout(timer);
  }
}

/** Express middleware factory enforcing Cloudflare Turnstile verification. */
export function createTurnstileGuard(options: TurnstileGuardOptions = {}): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): Promise<void> => executeTurnstileCheck(options, req, next);
}

/** Default production middleware enforcing Cloudflare Turnstile verification on `POST /analyze`. */
export function verifyTurnstileGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeTurnstileCheck({}, req, next);
}
