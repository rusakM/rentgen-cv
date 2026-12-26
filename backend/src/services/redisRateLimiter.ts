import { ErrorCode } from '@shared/enums';
import { RateLimit } from '../core/env.js';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import type { RateLimitRedisStore, RedisRateLimiter, RedisRateLimiterOptions } from '../models/security.js';

const DEFAULT_MAX_REQUESTS = 3;
const DEFAULT_TTL_SECONDS = 86_400;
const DEFAULT_KEY_PREFIX = 'ratelimit:analyze:';

interface ResolvedRateLimitConfig {
  store: RateLimitRedisStore;
  maxRequests: number;
  ttlSeconds: number;
  keyPrefix: string;
  whitelistedIps: Set<string>;
}

function normalizeIp(ip: string): string {
  const trimmed = ip.trim();
  return trimmed.startsWith('::ffff:') ? trimmed.slice('::ffff:'.length) : trimmed;
}

function parseCounter(rawValue: string | null): number {
  if (rawValue === null) {
    return 0;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function buildRateLimitKey(keyPrefix: string, normalizedIp: string): string {
  return `${keyPrefix}${normalizedIp}`;
}

async function checkIpLimit(config: ResolvedRateLimitConfig, ip: string): Promise<void> {
  const normalizedIp = normalizeIp(ip);
  if (config.whitelistedIps.has(normalizedIp)) {
    return;
  }

  const currentCount = parseCounter(await config.store.get(buildRateLimitKey(config.keyPrefix, normalizedIp)));
  if (currentCount >= config.maxRequests) {
    throw new AppError(ErrorCode.RATE_LIMIT_EXCEEDED, HttpStatus.TOO_MANY_REQUESTS, 'Rate limit exceeded', {
      maxRequests: config.maxRequests,
      windowSeconds: config.ttlSeconds,
    });
  }
}

async function incrementIpCounter(config: ResolvedRateLimitConfig, ip: string): Promise<number> {
  const normalizedIp = normalizeIp(ip);
  if (config.whitelistedIps.has(normalizedIp)) {
    return 0;
  }

  const key = buildRateLimitKey(config.keyPrefix, normalizedIp);
  const nextCount = await config.store.incr(key);

  if (nextCount === 1) {
    await config.store.expire(key, config.ttlSeconds);
  }

  return nextCount;
}

async function consumeIpLimit(config: ResolvedRateLimitConfig, ip: string): Promise<void> {
  const normalizedIp = normalizeIp(ip);
  if (config.whitelistedIps.has(normalizedIp)) {
    return;
  }

  const count = await incrementIpCounter(config, normalizedIp);
  if (count > config.maxRequests) {
    throw new AppError(ErrorCode.RATE_LIMIT_EXCEEDED, HttpStatus.TOO_MANY_REQUESTS, 'Rate limit exceeded', {
      maxRequests: config.maxRequests,
      windowSeconds: config.ttlSeconds,
    });
  }
}

/**
 * Creates a Redis-backed IP rate limiter supporting both pre-upload check/increment
 * and atomic fixed-window throttling for standard endpoints.
 */
export function createRedisRateLimiter(store: RateLimitRedisStore, options: RedisRateLimiterOptions = {}): RedisRateLimiter {
  const config: ResolvedRateLimitConfig = {
    store,
    maxRequests: options.maxRequests ?? DEFAULT_MAX_REQUESTS,
    ttlSeconds: options.ttlSeconds ?? DEFAULT_TTL_SECONDS,
    keyPrefix: options.keyPrefix ?? DEFAULT_KEY_PREFIX,
    whitelistedIps: new Set((options.whitelist ?? RateLimit.WHITELIST).map((entry) => normalizeIp(entry))),
  };

  return {
    checkLimit: (ip: string): Promise<void> => checkIpLimit(config, ip),
    increment: (ip: string): Promise<number> => incrementIpCounter(config, ip),
    consumeLimit: (ip: string): Promise<void> => consumeIpLimit(config, ip),
  };
}
