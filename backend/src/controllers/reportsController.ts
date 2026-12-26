import type { ExportPdfRequest, SendEmailRequest, SendEmailResponse, UnlockReportRequest, UnlockReportResponse } from '@shared/types';
import type { NextFunction, Request, Response, Router } from 'express';
import { HttpStatus } from '../core/enums.js';
import { rateLimitEmailGuard, rateLimitPdfExportGuard, rateLimitReportsGuard } from '../middlewares/rateLimitGuard.js';
import { requireJsonContentType } from '../middlewares/requireJsonContentType.js';
import { noStoreHeaders } from '../middlewares/securityHeaders.js';
import { validateReportAccessBody, validateSendEmailBody } from '../middlewares/validateBody.js';
import { API_ROUTES } from '../routes.js';
import { getDefaultReportAccessService } from '../services/reportAccessService.js';

/** Handles `POST /api/v1/reports/unlock` returning the decrypted `FullAnalysisReport` once paid. */
export async function handleUnlockReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  const payload = req.body as UnlockReportRequest;

  try {
    const responsePayload: UnlockReportResponse = await getDefaultReportAccessService().unlockReport(payload);
    res.status(HttpStatus.OK).json(responsePayload);
  } catch (err) {
    next(err);
  }
}

/** Handles `POST /api/v1/reports/export-pdf` returning generated binary PDF buffer in RAM. */
export async function handleExportPdf(req: Request, res: Response, next: NextFunction): Promise<void> {
  const payload = req.body as ExportPdfRequest;

  try {
    const { buffer, filename } = await getDefaultReportAccessService().exportPdf(payload);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(HttpStatus.OK).send(buffer);
  } catch (err) {
    next(err);
  }
}

/** Handles `POST /api/v1/reports/send-email` sending the report PDF once via Brevo SMTP. */
export async function handleSendEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  const payload = req.body as SendEmailRequest;

  try {
    const responsePayload: SendEmailResponse = await getDefaultReportAccessService().sendEmail(payload);
    res.status(HttpStatus.OK).json(responsePayload);
  } catch (err) {
    next(err);
  }
}

/** Registers report unlock, PDF export, and email delivery endpoints onto the shared API router. */
export default function setupRouting(router: Router): void {
  router.post(API_ROUTES.reports.unlock, noStoreHeaders, requireJsonContentType, rateLimitReportsGuard, validateReportAccessBody, handleUnlockReport);
  router.post(API_ROUTES.reports.exportPdf, noStoreHeaders, requireJsonContentType, rateLimitPdfExportGuard, validateReportAccessBody, handleExportPdf);
  router.post(API_ROUTES.reports.sendEmail, noStoreHeaders, requireJsonContentType, rateLimitEmailGuard, validateSendEmailBody, handleSendEmail);
}
