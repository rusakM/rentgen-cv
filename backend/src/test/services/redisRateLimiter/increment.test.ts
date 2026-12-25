import { describe, expect, it, vi } from 'vitest';
import type { RateLimitRedisStore } from '../../../models/security.js';
import { createRedisRateLimiter } from '../../../services/redisRateLimiter.js';

describe('RedisRateLimiter.increment', () => {
  it('increments IP counter and sets 86400s TTL for a new key (count === 1)', async () => {
    const store: RateLimitRedisStore = {
      get: vi.fn(),
      incr: vi.fn().mockResolvedValue(1),
      expire: vi.fn().mockResolvedValue(1),
    };
    const limiter = createRedisRateLimiter(store);

    const nextCount = await limiter.increment('198.51.100.5');

    expect(nextCount).toBe(1);
    expect(store.incr).toHaveBeenCalledWith('ratelimit:analyze:198.51.100.5');
    expect(store.expire).toHaveBeenCalledWith('ratelimit:analyze:198.51.100.5', 86400);
  });

  it('does not reset TTL when incrementing an existing key (count > 1)', async () => {
    const store: RateLimitRedisStore = {
      get: vi.fn(),
      incr: vi.fn().mockResolvedValue(2),
      expire: vi.fn(),
    };
    const limiter = createRedisRateLimiter(store);

    const nextCount = await limiter.increment('198.51.100.5');

    expect(nextCount).toBe(2);
    expect(store.incr).toHaveBeenCalledWith('ratelimit:analyze:198.51.100.5');
    expect(store.expire).not.toHaveBeenCalled();
  });

  it('returns 0 without touching Redis when IP is on the whitelist', async () => {
    const store: RateLimitRedisStore = {
      get: vi.fn(),
      incr: vi.fn(),
      expire: vi.fn(),
    };
    const limiter = createRedisRateLimiter(store, {
      whitelist: ['127.0.0.1'],
    });

    expect(await limiter.increment('127.0.0.1')).toBe(0);
    expect(await limiter.increment('::ffff:127.0.0.1')).toBe(0);
    expect(store.incr).not.toHaveBeenCalled();
    expect(store.expire).not.toHaveBeenCalled();
  });
});
