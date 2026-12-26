import { ErrorCode } from '@shared/enums';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import type { RateLimitRedisStore } from '../../../models/security.js';
import { createRedisRateLimiter } from '../../../services/redisRateLimiter.js';

describe('RedisRateLimiter.checkLimit & consumeLimit', () => {
  it('allows requests when IP counter is absent or below maxRequests (3)', async () => {
    for (const storedValue of [null, '1', '2']) {
      const store: RateLimitRedisStore = { get: vi.fn().mockResolvedValue(storedValue), incr: vi.fn(), expire: vi.fn() };
      const limiter = createRedisRateLimiter(store);

      await expect(limiter.checkLimit('203.0.113.10')).resolves.toBeUndefined();
      expect(store.get).toHaveBeenCalledWith('ratelimit:analyze:203.0.113.10');
      expect(store.incr).not.toHaveBeenCalled();
    }
  });

  it('throws 429 RATE_LIMIT_EXCEEDED on checkLimit or consumeLimit over maxRequests', async () => {
    const storeCheck: RateLimitRedisStore = { get: vi.fn().mockResolvedValue('3'), incr: vi.fn(), expire: vi.fn() };
    await expect(createRedisRateLimiter(storeCheck).checkLimit('203.0.113.11')).rejects.toMatchObject({
      code: ErrorCode.RATE_LIMIT_EXCEEDED,
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(storeCheck.incr).not.toHaveBeenCalled();

    const storeConsume: RateLimitRedisStore = { get: vi.fn(), incr: vi.fn().mockResolvedValue(21), expire: vi.fn() };
    await expect(
      createRedisRateLimiter(storeConsume, { keyPrefix: 'ratelimit:checkout:', maxRequests: 20, ttlSeconds: 900 }).consumeLimit('203.0.113.12'),
    ).rejects.toMatchObject({
      code: ErrorCode.RATE_LIMIT_EXCEEDED,
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('bypasses Redis check and allows whitelisted IPs (including IPv4-mapped IPv6)', async () => {
    const store: RateLimitRedisStore = { get: vi.fn(), incr: vi.fn(), expire: vi.fn() };
    const limiter = createRedisRateLimiter(store, { whitelist: ['127.0.0.1', '::1'] });

    await expect(limiter.checkLimit('127.0.0.1')).resolves.toBeUndefined();
    await expect(limiter.checkLimit('::ffff:127.0.0.1')).resolves.toBeUndefined();
    await expect(limiter.consumeLimit('::1')).resolves.toBeUndefined();
    expect(store.get).not.toHaveBeenCalled();
    expect(store.incr).not.toHaveBeenCalled();
  });
});
