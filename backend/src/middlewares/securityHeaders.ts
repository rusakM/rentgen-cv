import type { NextFunction, Request, Response } from 'express';

/** Prevents browsers, CDNs, or proxies from caching sensitive responses on disk. */
export function noStoreHeaders(req: Request, res: Response, next: NextFunction): void {
  void req;
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}
