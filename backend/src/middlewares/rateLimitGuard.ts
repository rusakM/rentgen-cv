import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { RedisRateLimiter } from '../models/security.js';

/**
 * Express middleware verifying per-IP rate limits prior to Multer buffering.
 */
export function createRateLimitGuard(rateLimiter: RedisRateLimiter): RequestHandler {
  return async function rateLimitGuard(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    void res;
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    try {
      await rateLimiter.checkLimit(clientIp);
      next();
    } catch (error) {
      next(error);
    }
  };
}
