import type { UnlockReportRequest, UnlockReportResponse } from '@shared/types';
import type { PaymentSessionRepository } from '../repositories/paymentSessionRepository.js';
import type { ReportCryptoService } from '../services/reportCryptoService.js';
import type { StripePaymentService } from './payments.js';

/** Dependencies required to verify payment and decrypt a full report. */
export interface ReportAccessServiceDeps {
  paymentSessionRepo: PaymentSessionRepository;
  paymentService: Pick<StripePaymentService, 'verifyCheckoutSessionPaid'>;
  reportCrypto: ReportCryptoService;
}

/** Handles payment verification (with Stripe fallback) and report decryption. */
export interface ReportAccessService {
  unlockReport(input: UnlockReportRequest): Promise<UnlockReportResponse>;
}

/** Optional overrides for `reportsController.setupRouting`. */
export interface ReportsControllerDeps {
  reportAccessService: ReportAccessService;
}
