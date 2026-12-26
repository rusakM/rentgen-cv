/** Minimal Redis command subset required by `RedisRateLimiter`. */
export interface RateLimitRedisStore {
  get(key: string): Promise<string | null>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
}

/** Optional configuration overrides for `createRedisRateLimiter`. */
export interface RedisRateLimiterOptions {
  maxRequests?: number;
  ttlSeconds?: number;
  keyPrefix?: string;
  whitelist?: readonly string[];
}

/** IP-based fixed-window rate limiter supporting split pre-upload check and atomic endpoint throttling. */
export interface RedisRateLimiter {
  checkLimit(ip: string): Promise<void>;
  increment(ip: string): Promise<number>;
  consumeLimit(ip: string): Promise<void>;
}

/** Injectable Fetch signature for Cloudflare Turnstile verification. */
export type FetchFn = typeof fetch;

/** Configuration options for `createTurnstileGuard`. */
export interface TurnstileGuardOptions {
  secretKey?: string;
  fetchFn?: FetchFn;
  timeoutMs?: number;
  verifyUrl?: string;
}
