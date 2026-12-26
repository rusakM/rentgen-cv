import type {
  ExportPdfRequest,
  SendEmailRequest,
  SendEmailResponse,
  UnlockReportRequest,
  UnlockReportResponse,
} from '@shared/types';
import { AppError } from '../core/errors.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import type {
  ExportedPdfResult,
  ReportAccessService,
  ReportAccessServiceDeps,
} from '../models/reports.js';
import {
  createPaymentSessionRepository,
  DEFAULT_MAX_PDF_EXPORTS,
  type ClaimEmailSendResult,
  type PaymentSessionRecord,
} from '../repositories/paymentSessionRepository.js';
import { getDefaultEmailService } from './emailService.js';
import {
  getDefaultPdfReportService,
  getReportPdfFilename,
} from './pdfReportService.js';
import { createReportCryptoService } from './reportCryptoService.js';
import { getDefaultStripePaymentService } from './stripePaymentService.js';

let cachedDefaultReportAccessService: ReportAccessService | null = null;

async function ensurePaidSession(
  reportId: string,
  deps: ReportAccessServiceDeps,
): Promise<PaymentSessionRecord> {
  const session = await deps.paymentSessionRepo.findById(reportId);
  if (!session) {
    throw new AppError('REPORT_NOT_FOUND', 404, 'Report session not found');
  }

  if (session.status === 'PAID') {
    return session;
  }

  if (session.status === 'PENDING' && session.stripeSessionId) {
    const paidInStripe = await deps.paymentService.verifyCheckoutSessionPaid(
      session.stripeSessionId,
    );
    if (paidInStripe) {
      const updated = await deps.paymentSessionRepo.markPaidIdempotent(reportId);
      return updated ?? { ...session, status: 'PAID' };
    }
  }

  throw new AppError('REPORT_NOT_PAID', 403, 'Payment is required to unlock this report');
}

function assertEmailClaimed(claim: ClaimEmailSendResult): void {
  if (claim === 'NOT_FOUND') {
    throw new AppError('REPORT_NOT_FOUND', 404, 'Report session not found');
  }
  if (claim === 'NOT_PAID') {
    throw new AppError('REPORT_NOT_PAID', 403, 'Payment is required before emailing this report');
  }
  if (claim === 'ALREADY_SENT') {
    throw new AppError(
      'EMAIL_ALREADY_SENT',
      409,
      'Report has already been sent to an email address',
    );
  }
}

/** Builds `ReportAccessService` checking payment status, decrypting, exporting PDFs, and sending emails. */
export function createReportAccessService(deps: ReportAccessServiceDeps): ReportAccessService {
  const logEvent = deps.logEvent ?? ((message: string) => console.info(message));

  return {
    async unlockReport(input: UnlockReportRequest): Promise<UnlockReportResponse> {
      await ensurePaidSession(input.reportId, deps);

      const report = deps.reportCrypto.decrypt(input.reportId, input.encryptedPayload);
      return { report };
    },

    async exportPdf(input: ExportPdfRequest): Promise<ExportedPdfResult> {
      const session = await ensurePaidSession(input.reportId, deps);
      if (session.pdfExportedCount >= DEFAULT_MAX_PDF_EXPORTS) {
        throw new AppError(
          'PDF_EXPORT_LIMIT_REACHED',
          429,
          'PDF export limit reached for this report',
        );
      }

      const report = deps.reportCrypto.decrypt(input.reportId, input.encryptedPayload);
      const pdfService = deps.pdfReportService ?? getDefaultPdfReportService();
      const buffer = await pdfService.generatePdf(report);

      const incremented = await deps.paymentSessionRepo.incrementPdfCount(
        input.reportId,
        DEFAULT_MAX_PDF_EXPORTS,
      );
      if (!incremented) {
        throw new AppError(
          'PDF_EXPORT_LIMIT_REACHED',
          429,
          'PDF export limit reached for this report',
        );
      }

      return {
        buffer,
        filename: getReportPdfFilename(report.language),
      };
    },

    async sendEmail(input: SendEmailRequest): Promise<SendEmailResponse> {
      const claim = await deps.paymentSessionRepo.claimEmailSend(input.reportId);
      assertEmailClaimed(claim);

      const pdfService = deps.pdfReportService ?? getDefaultPdfReportService();
      const emailService = deps.emailService ?? getDefaultEmailService();

      try {
        const report = deps.reportCrypto.decrypt(input.reportId, input.encryptedPayload);
        const pdfBuffer = await pdfService.generatePdf(report);

        await emailService.sendReportEmail({
          recipientEmail: input.email,
          report,
          pdfBuffer,
        });

        logEvent(`${input.reportId} EMAIL_DISPATCHED`);
        return { sent: true };
      } catch (error) {
        await deps.paymentSessionRepo.rollbackEmailSend(input.reportId);
        logEvent(`${input.reportId} EMAIL_DELIVERY_FAILED`);

        if (error instanceof AppError) {
          throw error;
        }
        throw new AppError('EMAIL_DELIVERY_FAILED', 502, 'Failed to deliver report email');
      }
    },
  };
}

/** Lazily constructs and shares the default `ReportAccessService` for production routing. */
export function getDefaultReportAccessService(): ReportAccessService {
  if (!cachedDefaultReportAccessService) {
    cachedDefaultReportAccessService = createReportAccessService({
      paymentSessionRepo: createPaymentSessionRepository(getSharedPgPool()),
      paymentService: getDefaultStripePaymentService(),
      reportCrypto: createReportCryptoService(),
      pdfReportService: getDefaultPdfReportService(),
      emailService: getDefaultEmailService(),
    });
  }

  return cachedDefaultReportAccessService;
}
