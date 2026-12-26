import type { UnlockReportResponse } from '@shared/types';
import type { NextFunction, Request, Response, Router } from 'express';
import { AppError } from '../core/errors.js';
import type { ReportsControllerDeps } from '../models/reports.js';
import { API_ROUTES } from '../routes.js';
import { reportAccessSchema } from '../schemas/reportsSchema.js';
import { getDefaultReportAccessService } from '../services/reportAccessService.js';

/** Registers report unlock, export, and delivery endpoints on the shared API router. */
export default function setupRouting(
  router: Router,
  deps?: ReportsControllerDeps,
): void {
  async function handleUnlockReport(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { error, value } = reportAccessSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    if (error || !value) {
      next(
        new AppError(
          'VALIDATION_ERROR',
          400,
          error?.details[0]?.message ?? 'Invalid unlock request payload',
        ),
      );
      return;
    }

    try {
      const accessService = deps?.reportAccessService ?? getDefaultReportAccessService();
      const responsePayload: UnlockReportResponse = await accessService.unlockReport(value);
      res.status(200).json(responsePayload);
    } catch (err) {
      next(err);
    }
  }

  router.post(API_ROUTES.reports.unlock, handleUnlockReport);
}
