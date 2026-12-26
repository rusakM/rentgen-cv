import { ErrorCode } from '@shared/enums';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type Joi from 'joi';
import { HttpStatus } from '../core/enums.js';
import { AppError } from '../core/errors.js';
import { analyzeBodySchema } from '../schemas/analysisSchema.js';
import { checkoutBodySchema } from '../schemas/paymentsSchema.js';
import { reportAccessSchema, sendEmailSchema } from '../schemas/reportsSchema.js';

/** Validates and strips unknown fields from `req.body` against a Joi object schema. */
export function executeBodyValidation<T>(schema: Joi.ObjectSchema<T>, req: Request, next: NextFunction): void {
  const { error, value } = schema.validate(req.body, { abortEarly: true, stripUnknown: true });

  if (error || !value) {
    if (req.file) {
      req.file = undefined;
    }
    return next(new AppError(ErrorCode.VALIDATION_ERROR, HttpStatus.BAD_REQUEST, error?.details[0]?.message ?? 'Invalid request payload'));
  }

  req.body = value;
  next();
}

/** Creates an Express middleware validating `req.body` using the given Joi schema. */
export function createValidateBodyMiddleware<T>(schema: Joi.ObjectSchema<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => executeBodyValidation(schema, req, next);
}

/** Validates `POST /api/v1/analyze` multipart text fields. */
export function validateAnalysisBody(req: Request, _res: Response, next: NextFunction): void {
  executeBodyValidation(analyzeBodySchema, req, next);
}

/** Validates `POST /api/v1/payments/checkout` JSON body. */
export function validateCheckoutBody(req: Request, _res: Response, next: NextFunction): void {
  executeBodyValidation(checkoutBodySchema, req, next);
}

/** Validates `POST /api/v1/reports/unlock` and `/export-pdf` JSON bodies. */
export function validateReportAccessBody(req: Request, _res: Response, next: NextFunction): void {
  executeBodyValidation(reportAccessSchema, req, next);
}

/** Validates `POST /api/v1/reports/send-email` JSON body. */
export function validateSendEmailBody(req: Request, _res: Response, next: NextFunction): void {
  executeBodyValidation(sendEmailSchema, req, next);
}
