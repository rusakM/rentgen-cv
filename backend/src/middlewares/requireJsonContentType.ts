import { ErrorCode } from '@shared/enums';
import type { NextFunction, Request, Response } from 'express';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';

/** Rejects non-JSON `POST` payloads at the middleware boundary against content-type confusion. */
export function requireJsonContentType(req: Request, res: Response, next: NextFunction): void {
  void res;
  if (!req.is('application/json')) {
    return next(new AppError(ErrorCode.VALIDATION_ERROR, HttpStatus.UNSUPPORTED_MEDIA_TYPE, 'Content-Type must be application/json'));
  }

  next();
}
