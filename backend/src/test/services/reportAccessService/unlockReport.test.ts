import { ErrorCode, PaymentStatus, ReportLanguage, TargetMarket } from '@shared/enums';
import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import { AppError } from '../../../core/errors.js';
import type { PaymentSessionRecord, PaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';
import { createReportAccessService } from '../../../services/reportAccessService.js';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createSampleReport(reportId: string = REPORT_ID): FullAnalysisReport {
  return {
    reportId,
    createdAt: '2026-12-26T10:00:00.000Z',
    targetMarket: TargetMarket.PL_EU,
    language: ReportLanguage.PL,
    atsParsable: true,
    hasJobDescription: true,
    overallScore: 81,
    categories: { atsReadability: 90, impactAndMetrics: 72, keywordsMatch: 78, structureAndFormatting: 84 },
    summary: 'Dobrze ustrukturyzowane CV.',
    criticalIssues: ['Brak klauzuli RODO', 'Brak skali w projekcie X'],
    missingKeywords: ['Docker'],
    bulletRewrites: [
      { original: 'Praca nad backendem.', improved: 'Zoptymalizowałem API Node.js, skracając czas odpowiedzi o 35%.', reason: 'Dodaje mierzalny efekt.' },
    ],
    actionPlan: ['Dodaj metryki', 'Uzupełnij słowa kluczowe'],
  };
}

function createSessionRecord(overrides: Partial<PaymentSessionRecord> = {}): PaymentSessionRecord {
  return {
    reportId: REPORT_ID,
    status: PaymentStatus.UNPAID,
    stripeSessionId: null,
    pdfExportedCount: 0,
    emailSent: false,
    createdAt: new Date('2026-12-26T10:00:00.000Z'),
    paidAt: null,
    ...overrides,
  };
}

function createServiceHarness(options: { session?: PaymentSessionRecord | null; stripePaid?: boolean; stripeThrows?: boolean } = {}) {
  const reportCrypto = createReportCryptoService(TEST_KEY_HEX);
  const report = createSampleReport();
  const encryptedPayload = reportCrypto.encrypt(REPORT_ID, report);

  const paymentSessionRepo: PaymentSessionRepository = {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(options.session === undefined ? createSessionRecord({ status: PaymentStatus.PAID, paidAt: new Date() }) : options.session),
    markPending: vi.fn(),
    markPaidIdempotent: vi.fn().mockResolvedValue(createSessionRecord({ status: PaymentStatus.PAID, stripeSessionId: 'cs_test_1', paidAt: new Date() })),
    incrementPdfCount: vi.fn(),
    claimEmailSend: vi.fn(),
    rollbackEmailSend: vi.fn(),
  };

  const verifyCheckoutSessionPaid = options.stripeThrows
    ? vi.fn().mockRejectedValue(new AppError(ErrorCode.STRIPE_ERROR, HttpStatus.BAD_GATEWAY, 'Stripe lookup failed'))
    : vi.fn().mockResolvedValue(options.stripePaid ?? false);

  const service = createReportAccessService({ paymentSessionRepo, paymentService: { verifyCheckoutSessionPaid }, reportCrypto });
  return { service, paymentSessionRepo, verifyCheckoutSessionPaid, report, encryptedPayload };
}

describe('ReportAccessService.unlockReport', () => {
  it('decrypts and returns full report when DB session is PAID', async () => {
    const { service, verifyCheckoutSessionPaid, report, encryptedPayload } = createServiceHarness();
    expect(await service.unlockReport({ reportId: REPORT_ID, encryptedPayload })).toEqual({ report });
    expect(verifyCheckoutSessionPaid).not.toHaveBeenCalled();
  });

  it('verifies Stripe session fallback when status is PENDING and marks DB PAID when Stripe reports paid', async () => {
    const { service, paymentSessionRepo, verifyCheckoutSessionPaid, report, encryptedPayload } = createServiceHarness({
      session: createSessionRecord({ status: PaymentStatus.PENDING, stripeSessionId: 'cs_pending_123' }),
      stripePaid: true,
    });

    const result = await service.unlockReport({ reportId: REPORT_ID, encryptedPayload });
    expect(verifyCheckoutSessionPaid).toHaveBeenCalledWith('cs_pending_123');
    expect(paymentSessionRepo.markPaidIdempotent).toHaveBeenCalledWith(REPORT_ID);
    expect(result).toEqual({ report });
  });

  it('throws 403 REPORT_NOT_PAID for UNPAID reports or PENDING reports not yet paid in Stripe', async () => {
    const unpaid = createServiceHarness({ session: createSessionRecord({ status: PaymentStatus.UNPAID }) });
    await expect(unpaid.service.unlockReport({ reportId: REPORT_ID, encryptedPayload: unpaid.encryptedPayload })).rejects.toMatchObject({
      code: ErrorCode.REPORT_NOT_PAID,
      statusCode: HttpStatus.FORBIDDEN,
    });

    const pendingUnpaid = createServiceHarness({ session: createSessionRecord({ status: PaymentStatus.PENDING, stripeSessionId: 'cs_pending_123' }), stripePaid: false });
    await expect(
      pendingUnpaid.service.unlockReport({ reportId: REPORT_ID, encryptedPayload: pendingUnpaid.encryptedPayload }),
    ).rejects.toMatchObject({
      code: ErrorCode.REPORT_NOT_PAID,
      statusCode: HttpStatus.FORBIDDEN,
    });
    expect(pendingUnpaid.paymentSessionRepo.markPaidIdempotent).not.toHaveBeenCalled();
  });

  it('throws 404 REPORT_NOT_FOUND when report session does not exist and blocks AAD/tamper mismatches', async () => {
    const missing = createServiceHarness({ session: null });
    await expect(missing.service.unlockReport({ reportId: REPORT_ID, encryptedPayload: missing.encryptedPayload })).rejects.toMatchObject({
      code: ErrorCode.REPORT_NOT_FOUND,
      statusCode: HttpStatus.NOT_FOUND,
    });

    const paid = createServiceHarness();
    const otherEncrypted = createReportCryptoService(TEST_KEY_HEX).encrypt(
      '22222222-2222-4222-8222-222222222222',
      createSampleReport('22222222-2222-4222-8222-222222222222'),
    );
    await expect(paid.service.unlockReport({ reportId: REPORT_ID, encryptedPayload: otherEncrypted })).rejects.toMatchObject({
      code: ErrorCode.DECRYPTION_FAILED,
      statusCode: HttpStatus.FORBIDDEN,
    });
  });

  it('propagates 502 STRIPE_ERROR when PENDING fallback lookup fails', async () => {
    const failedFallback = createServiceHarness({
      session: createSessionRecord({ status: PaymentStatus.PENDING, stripeSessionId: 'cs_pending_123' }),
      stripeThrows: true,
    });

    await expect(
      failedFallback.service.unlockReport({ reportId: REPORT_ID, encryptedPayload: failedFallback.encryptedPayload }),
    ).rejects.toMatchObject({
      code: ErrorCode.STRIPE_ERROR,
      statusCode: HttpStatus.BAD_GATEWAY,
    });
  });
});
