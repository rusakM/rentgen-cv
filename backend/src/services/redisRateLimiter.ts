import { RateLimit } from '../core/env.js';
import { AppError } from '../core/errors.js';
import type {
  RateLimitRedisStore,
  RedisRateLimiter,
  RedisRateLimiterOptions,
} from '../models/security.js';

const DEFAULT_MAX_REQUESTS = 3;
const DEFAULT_TTL_SECONDS = 86_400;
const DEFAULT_KEY_PREFIX = 'ratelimit:analyze:';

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

/**
 * Creates a Redis-backed IP rate limiter where limit checks run pre-upload and
 * increments happen only after readable PDF extraction succeeds.
 */
export function createRedisRateLimiter(
  store: RateLimitRedisStore,
  options: RedisRateLimiterOptions = {},
): RedisRateLimiter {
  const maxRequests = options.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  const keyPrefix = options.keyPrefix ?? DEFAULT_KEY_PREFIX;
  const whitelistedIps = new Set(
    (options.whitelist ?? RateLimit.WHITELIST).map((entry) => normalizeIp(entry)),
  );

  function buildKey(normalizedIp: string): string {
    return `${keyPrefix}${normalizedIp}`;
  }

  return {
    async checkLimit(ip: string): Promise<void> {
      const normalizedIp = normalizeIp(ip);
      if (whitelistedIps.has(normalizedIp)) {
        return;
      }

      const currentCount = parseCounter(await store.get(buildKey(normalizedIp)));
      if (currentCount >= maxRequests) {
        throw new AppError(
          'RATE_LIMIT_EXCEEDED',
          429,
          'Daily analysis limit reached (max 3 per 24h)',
          { maxRequests, windowSeconds: ttlSeconds },
        );
      }
    },

    async increment(ip: string): Promise<number> {
      const normalizedIp = normalizeIp(ip);
      if (whitelistedIps.has(normalizedIp)) {
        return 0;
      }

      const key = buildKey(normalizedIp);
      const nextCount = await store.incr(key);

      if (nextCount === 1) {
        await store.expire(key, ttlSeconds);
      }

      return nextCount;
    },
  };
}
