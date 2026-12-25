import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import type { RateLimitRedisStore } from '../../../models/security.js';
import { createRedisRateLimiter } from '../../../services/redisRateLimiter.js';

describe('RedisRateLimiter.checkLimit', () => {
  it('allows requests when IP counter is absent or below maxRequests (3)', async () => {
    for (const storedValue of [null, '1', '2']) {
      const store: RateLimitRedisStore = {
        get: vi.fn().mockResolvedValue(storedValue),
        incr: vi.fn(),
        expire: vi.fn(),
      };
      const limiter = createRedisRateLimiter(store);

      await expect(limiter.checkLimit('203.0.113.10')).resolves.toBeUndefined();
      expect(store.get).toHaveBeenCalledWith('ratelimit:analyze:203.0.113.10');
      expect(store.incr).not.toHaveBeenCalled();
    }
  });

  it('throws 429 RATE_LIMIT_EXCEEDED when IP counter is >= 3 without incrementing', async () => {
    for (const storedValue of ['3', '5']) {
      const store: RateLimitRedisStore = {
        get: vi.fn().mockResolvedValue(storedValue),
        incr: vi.fn(),
        expire: vi.fn(),
      };
      const limiter = createRedisRateLimiter(store);

      let caught: unknown;
      try {
        await limiter.checkLimit('203.0.113.11');
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(AppError);
      if (caught instanceof AppError) {
        expect(caught.code).toBe('RATE_LIMIT_EXCEEDED');
        expect(caught.statusCode).toBe(429);
      }
      expect(store.incr).not.toHaveBeenCalled();
    }
  });

  it('bypasses Redis check and allows whitelisted IPs (including IPv4-mapped IPv6)', async () => {
    const store: RateLimitRedisStore = {
      get: vi.fn(),
      incr: vi.fn(),
      expire: vi.fn(),
    };
    const limiter = createRedisRateLimiter(store, {
      whitelist: ['127.0.0.1', '::1'],
    });

    await expect(limiter.checkLimit('127.0.0.1')).resolves.toBeUndefined();
    await expect(limiter.checkLimit('::ffff:127.0.0.1')).resolves.toBeUndefined();
    await expect(limiter.checkLimit('::1')).resolves.toBeUndefined();
    expect(store.get).not.toHaveBeenCalled();
  });
});
