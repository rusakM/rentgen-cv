import type {
  SendEmailRequest,
  SendEmailResponse,
  UnlockReportRequest,
  UnlockReportResponse,
} from '@shared/types';
import type { NextFunction, Request, Response, Router } from 'express';
import type Joi from 'joi';
import { AppError } from '../core/errors.js';
import type { ReportsControllerDeps } from '../models/reports.js';
import { API_ROUTES } from '../routes.js';
import { reportAccessSchema, sendEmailSchema } from '../schemas/reportsSchema.js';
import { getDefaultReportAccessService } from '../services/reportAccessService.js';

function validateBody<T>(
  schema: Joi.ObjectSchema<T>,
  body: unknown,
  next: NextFunction,
): T | null {
  const { error, value } = schema.validate(body, {
    abortEarly: true,
    stripUnknown: true,
  });

  if (error || !value) {
    next(
      new AppError(
        'VALIDATION_ERROR',
        400,
        error?.details[0]?.message ?? 'Invalid request payload',
      ),
    );
    return null;
  }

  return value;
}

/** Registers report unlock, PDF export, and delivery endpoints on the shared API router. */
export default function setupRouting(
  router: Router,
  deps?: ReportsControllerDeps,
): void {
  async function handleUnlockReport(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const payload = validateBody<UnlockReportRequest>(reportAccessSchema, req.body, next);
    if (!payload) {
      return;
    }

    try {
      const accessService = deps?.reportAccessService ?? getDefaultReportAccessService();
      const responsePayload: UnlockReportResponse = await accessService.unlockReport(payload);
      res.status(200).json(responsePayload);
    } catch (err) {
      next(err);
    }
  }

  async function handleExportPdf(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const payload = validateBody<UnlockReportRequest>(reportAccessSchema, req.body, next);
    if (!payload) {
      return;
    }

    try {
      const accessService = deps?.reportAccessService ?? getDefaultReportAccessService();
      const { buffer, filename } = await accessService.exportPdf(payload);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  }

  async function handleSendEmail(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const payload = validateBody<SendEmailRequest>(sendEmailSchema, req.body, next);
    if (!payload) {
      return;
    }

    try {
      const accessService = deps?.reportAccessService ?? getDefaultReportAccessService();
      const responsePayload: SendEmailResponse = await accessService.sendEmail(payload);
      res.status(200).json(responsePayload);
    } catch (err) {
      next(err);
    }
  }

  router.post(API_ROUTES.reports.unlock, handleUnlockReport);
  router.post(API_ROUTES.reports.exportPdf, handleExportPdf);
  router.post(API_ROUTES.reports.sendEmail, handleSendEmail);
}
