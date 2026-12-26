import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { getRedisClient } from '../core/redisClient.js';
import type { RedisRateLimiter } from '../models/security.js';
import { createRedisRateLimiter } from '../services/redisRateLimiter.js';

const ONE_MINUTE_SECONDS = 60;
const FIFTEEN_MINUTES_SECONDS = 900;

let cachedAnalyzeLimiter: RedisRateLimiter | null = null;
let cachedAnalyzeBurstLimiter: RedisRateLimiter | null = null;
let cachedHealthLimiter: RedisRateLimiter | null = null;
let cachedCheckoutLimiter: RedisRateLimiter | null = null;
let cachedReportsLimiter: RedisRateLimiter | null = null;
let cachedPdfExportLimiter: RedisRateLimiter | null = null;
let cachedEmailLimiter: RedisRateLimiter | null = null;

function extractClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getAnalyzeLimiter(): RedisRateLimiter {
  cachedAnalyzeLimiter ??= createRedisRateLimiter(getRedisClient());
  return cachedAnalyzeLimiter;
}

function getAnalyzeBurstLimiter(): RedisRateLimiter {
  cachedAnalyzeBurstLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:analyze-burst:',
    maxRequests: 10,
    ttlSeconds: ONE_MINUTE_SECONDS,
  });
  return cachedAnalyzeBurstLimiter;
}

function getHealthLimiter(): RedisRateLimiter {
  cachedHealthLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:health:',
    maxRequests: 60,
    ttlSeconds: ONE_MINUTE_SECONDS,
  });
  return cachedHealthLimiter;
}

function getCheckoutLimiter(): RedisRateLimiter {
  cachedCheckoutLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:checkout:',
    maxRequests: 20,
    ttlSeconds: FIFTEEN_MINUTES_SECONDS,
  });
  return cachedCheckoutLimiter;
}

function getReportsLimiter(): RedisRateLimiter {
  cachedReportsLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:reports:',
    maxRequests: 60,
    ttlSeconds: FIFTEEN_MINUTES_SECONDS,
  });
  return cachedReportsLimiter;
}

function getPdfExportLimiter(): RedisRateLimiter {
  cachedPdfExportLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:pdf:',
    maxRequests: 20,
    ttlSeconds: FIFTEEN_MINUTES_SECONDS,
  });
  return cachedPdfExportLimiter;
}

function getEmailLimiter(): RedisRateLimiter {
  cachedEmailLimiter ??= createRedisRateLimiter(getRedisClient(), {
    keyPrefix: 'ratelimit:email:',
    maxRequests: 10,
    ttlSeconds: FIFTEEN_MINUTES_SECONDS,
  });
  return cachedEmailLimiter;
}

/** Executes a fail-closed rate-limiter check or atomic consume before passing control downstream. */
export async function executeRateLimitCheck(rateLimiter: RedisRateLimiter, consume: boolean, req: Request, next: NextFunction): Promise<void> {
  const clientIp = extractClientIp(req);

  try {
    if (consume) {
      await rateLimiter.consumeLimit(clientIp);
    } else {
      await rateLimiter.checkLimit(clientIp);
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Express middleware factory checking per-IP rate limits prior to heavy body parsing. */
export function createRateLimitGuard(rateLimiter: RedisRateLimiter): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): Promise<void> => executeRateLimitCheck(rateLimiter, false, req, next);
}

/** Throttles short-window `/analyze` bursts (10 req / min) prior to Turnstile and daily quota check. */
export function rateLimitAnalyzeBurstGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getAnalyzeBurstLimiter(), true, req, next);
}

/** Checks daily `/analyze` quota prior to Turnstile and Multer buffering (incremented after PDF parse). */
export function rateLimitAnalyzeGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getAnalyzeLimiter(), false, req, next);
}

/** Throttles `/health` readiness probes per IP (60 req / min) to protect PG pool and Redis sockets. */
export function rateLimitHealthGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getHealthLimiter(), true, req, next);
}

/** Throttles `/payments/checkout` requests per IP (20 req / 15 min) against Stripe session spam. */
export function rateLimitCheckoutGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getCheckoutLimiter(), true, req, next);
}

/** Throttles `/reports/unlock` requests per IP (60 req / 15 min) allowing legitimate Stripe return retries. */
export function rateLimitReportsGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getReportsLimiter(), true, req, next);
}

/** Throttles `/reports/export-pdf` requests per IP (20 req / 15 min) to protect VPS RAM/CPU. */
export function rateLimitPdfExportGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getPdfExportLimiter(), true, req, next);
}

/** Throttles `/reports/send-email` requests per IP (10 req / 15 min) to protect Brevo SMTP quota. */
export function rateLimitEmailGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  return executeRateLimitCheck(getEmailLimiter(), true, req, next);
}
