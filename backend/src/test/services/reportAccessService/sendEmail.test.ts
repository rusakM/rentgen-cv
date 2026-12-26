import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import type {
  ClaimEmailSendResult,
  PaymentSessionRepository,
} from '../../../repositories/paymentSessionRepository.js';
import { createReportAccessService } from '../../../services/reportAccessService.js';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const REPORT_ID = '11111111-1111-4111-8111-111111111111';
const SECRET_EMAIL = 'private-candidate@example.com';

function createReport(): FullAnalysisReport {
  return {
    reportId: REPORT_ID,
    createdAt: '2026-12-26T10:30:00.000Z',
    targetMarket: 'PL_EU',
    language: 'PL',
    atsParsable: true,
    hasJobDescription: true,
    overallScore: 86,
    categories: {
      atsReadability: 92,
      impactAndMetrics: 80,
      keywordsMatch: 85,
      structureAndFormatting: 87,
    },
    summary: 'Bardzo dobry profil.',
    criticalIssues: ['Brak klauzuli RODO'],
    missingKeywords: [],
    bulletRewrites: [],
    actionPlan: ['Dodaj RODO'],
  };
}

function createHarness(options: {
  claimResult?: ClaimEmailSendResult;
  smtpFails?: boolean;
} = {}) {
  const reportCrypto = createReportCryptoService(TEST_KEY_HEX);
  const encryptedPayload = reportCrypto.encrypt(REPORT_ID, createReport());

  const paymentSessionRepo: PaymentSessionRepository = {
    create: vi.fn(),
    findById: vi.fn(),
    markPending: vi.fn(),
    markPaidIdempotent: vi.fn(),
    incrementPdfCount: vi.fn(),
    claimEmailSend: vi.fn().mockResolvedValue(options.claimResult ?? 'CLAIMED'),
    rollbackEmailSend: vi.fn().mockResolvedValue(undefined),
  };

  const pdfReportService = {
    generatePdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.7\nreport')),
  };

  const emailService = {
    sendReportEmail: options.smtpFails
      ? vi.fn().mockRejectedValue(new AppError('EMAIL_DELIVERY_FAILED', 502, 'SMTP error'))
      : vi.fn().mockResolvedValue(undefined),
  };

  const logEvent = vi.fn();

  const service = createReportAccessService({
    paymentSessionRepo,
    paymentService: { verifyCheckoutSessionPaid: vi.fn() },
    reportCrypto,
    pdfReportService,
    emailService,
    logEvent,
  });

  return {
    service,
    paymentSessionRepo,
    pdfReportService,
    emailService,
    logEvent,
    encryptedPayload,
  };
}

describe('ReportAccessService.sendEmail', () => {
  it('claims atomic lock, sends PDF email, returns { sent: true }, and never logs email address', async () => {
    const { service, paymentSessionRepo, emailService, logEvent, encryptedPayload } =
      createHarness({ claimResult: 'CLAIMED' });

    const result = await service.sendEmail({
      reportId: REPORT_ID,
      encryptedPayload,
      email: SECRET_EMAIL,
    });

    expect(result).toEqual({ sent: true });
    expect(paymentSessionRepo.claimEmailSend).toHaveBeenCalledWith(REPORT_ID);
    expect(emailService.sendReportEmail).toHaveBeenCalledTimes(1);
    expect(paymentSessionRepo.rollbackEmailSend).not.toHaveBeenCalled();

    expect(logEvent).toHaveBeenCalledWith(expect.stringContaining(REPORT_ID));
    for (const [loggedMessage] of logEvent.mock.calls) {
      expect(String(loggedMessage)).not.toContain(SECRET_EMAIL);
    }
  });

  it('rejects ALREADY_SENT (409), NOT_PAID (403), and NOT_FOUND (404) cleanly', async () => {
    const already = createHarness({ claimResult: 'ALREADY_SENT' });
    await expect(
      already.service.sendEmail({
        reportId: REPORT_ID,
        encryptedPayload: already.encryptedPayload,
        email: SECRET_EMAIL,
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_SENT', statusCode: 409 });

    const unpaid = createHarness({ claimResult: 'NOT_PAID' });
    await expect(
      unpaid.service.sendEmail({
        reportId: REPORT_ID,
        encryptedPayload: unpaid.encryptedPayload,
        email: SECRET_EMAIL,
      }),
    ).rejects.toMatchObject({ code: 'REPORT_NOT_PAID', statusCode: 403 });

    const missing = createHarness({ claimResult: 'NOT_FOUND' });
    await expect(
      missing.service.sendEmail({
        reportId: REPORT_ID,
        encryptedPayload: missing.encryptedPayload,
        email: SECRET_EMAIL,
      }),
    ).rejects.toMatchObject({ code: 'REPORT_NOT_FOUND', statusCode: 404 });

    expect(already.emailService.sendReportEmail).not.toHaveBeenCalled();
  });

  it('rolls back email_sent flag and logs without PII when SMTP delivery fails', async () => {
    const { service, paymentSessionRepo, logEvent, encryptedPayload } = createHarness({
      claimResult: 'CLAIMED',
      smtpFails: true,
    });

    await expect(
      service.sendEmail({
        reportId: REPORT_ID,
        encryptedPayload,
        email: SECRET_EMAIL,
      }),
    ).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_FAILED',
      statusCode: 502,
    });

    expect(paymentSessionRepo.rollbackEmailSend).toHaveBeenCalledWith(REPORT_ID);
    expect(logEvent).toHaveBeenCalledWith(expect.stringContaining('EMAIL_DELIVERY_FAILED'));
    for (const [loggedMessage] of logEvent.mock.calls) {
      expect(String(loggedMessage)).not.toContain(SECRET_EMAIL);
    }
  });
});
