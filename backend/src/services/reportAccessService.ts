import type { UnlockReportRequest, UnlockReportResponse } from '@shared/types';
import { AppError } from '../core/errors.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import type {
  ReportAccessService,
  ReportAccessServiceDeps,
} from '../models/reports.js';
import {
  createPaymentSessionRepository,
  type PaymentSessionRecord,
} from '../repositories/paymentSessionRepository.js';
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

/** Builds `ReportAccessService` checking DB payment status with Stripe fallback before decrypting. */
export function createReportAccessService(deps: ReportAccessServiceDeps): ReportAccessService {
  return {
    async unlockReport(input: UnlockReportRequest): Promise<UnlockReportResponse> {
      await ensurePaidSession(input.reportId, deps);

      const report = deps.reportCrypto.decrypt(input.reportId, input.encryptedPayload);
      return { report };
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
    });
  }

  return cachedDefaultReportAccessService;
}
