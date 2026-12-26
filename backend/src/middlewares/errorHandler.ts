import type { ApiErrorResponse } from '@shared/types';
import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../core/errors.js';

/** Optional error logger callback (must never log request bodies or PII). */
export type SafeErrorLogger = (message: string) => void;

/**
 * Creates the central Express error middleware mapping domain `AppError`s and unknown failures
 * into structured `ApiErrorResponse` JSON without logging sensitive request bodies.
 */
export function createErrorHandler(
  logError: SafeErrorLogger = (message) => console.error(message),
): ErrorRequestHandler {
  return function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err instanceof multer.MulterError) {
      const isFileTooLarge = err.code === 'LIMIT_FILE_SIZE';
      const payload: ApiErrorResponse = isFileTooLarge
        ? { code: 'FILE_TOO_LARGE', message: 'Uploaded PDF exceeds the 5 MB limit' }
        : { code: 'INVALID_FILE_FORMAT', message: 'Invalid file upload' };

      res.status(400).json(payload);
      return;
    }

    if (err instanceof AppError) {
      const payload: ApiErrorResponse =
        err.meta !== undefined
          ? { code: err.code, message: err.message, meta: err.meta }
          : { code: err.code, message: err.message };

      res.status(err.statusCode).json(payload);
      return;
    }

    const detail = err instanceof Error ? err.message : 'Unknown error';
    logError(`Unhandled error on ${req.method} ${req.originalUrl}: ${detail}`);

    const fallbackPayload: ApiErrorResponse = {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    };
    res.status(500).json(fallbackPayload);
  };
}

export const errorHandler: ErrorRequestHandler = createErrorHandler();
