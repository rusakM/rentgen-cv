import { ErrorCode } from '@shared/enums';
import type { ApiErrorResponse } from '@shared/types';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';

function isMalformedJsonError(err: unknown): boolean {
  return err instanceof SyntaxError && 'status' in err && (err as SyntaxError & { status?: unknown }).status === HttpStatus.BAD_REQUEST;
}

/**
 * Central Express error middleware mapping domain `AppError`s, Multer errors, malformed JSON,
 * and unexpected failures to structured `ApiErrorResponse` JSON without logging request bodies.
 */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    const isFileTooLarge = err.code === 'LIMIT_FILE_SIZE';
    const payload: ApiErrorResponse = isFileTooLarge
      ? { code: ErrorCode.FILE_TOO_LARGE, message: 'Uploaded PDF exceeds the 5 MB limit' }
      : { code: ErrorCode.INVALID_FILE_FORMAT, message: 'Invalid file upload' };

    res.status(HttpStatus.BAD_REQUEST).json(payload);
    return;
  }

  if (isMalformedJsonError(err)) {
    const payload: ApiErrorResponse = { code: ErrorCode.VALIDATION_ERROR, message: 'Malformed JSON request body' };
    res.status(HttpStatus.BAD_REQUEST).json(payload);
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
  console.error(`Unhandled error on ${req.method} ${req.originalUrl}: ${detail}`);

  const fallbackPayload: ApiErrorResponse = {
    code: ErrorCode.INTERNAL_ERROR,
    message: 'Internal server error',
  };
  res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(fallbackPayload);
}
