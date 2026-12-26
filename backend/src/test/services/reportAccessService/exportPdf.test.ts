import { ErrorCode, PaymentStatus, ReportLanguage, TargetMarket } from '@shared/enums';
import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import type { PaymentSessionRecord, PaymentSessionRepository } from '../../../repositories/paymentSessionRepository.js';
import { createReportAccessService } from '../../../services/reportAccessService.js';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createReport(language: ReportLanguage): FullAnalysisReport {
  return {
    reportId: REPORT_ID,
    createdAt: '2026-12-26T10:30:00.000Z',
    targetMarket: TargetMarket.PL_EU,
    language,
    atsParsable: true,
    hasJobDescription: false,
    overallScore: 84,
    categories: { atsReadability: 90, impactAndMetrics: 80, keywordsMatch: null, structureAndFormatting: 82 },
    summary: 'Mocny profil.',
    criticalIssues: ['Brak klauzuli RODO'],
    missingKeywords: [],
    bulletRewrites: [],
    actionPlan: ['Dodaj RODO'],
  };
}

function createPaidSession(pdfExportedCount = 0): PaymentSessionRecord {
  return {
    reportId: REPORT_ID,
    status: PaymentStatus.PAID,
    stripeSessionId: 'cs_123',
    pdfExportedCount,
    emailSent: false,
    createdAt: new Date('2026-12-26T10:00:00.000Z'),
    paidAt: new Date('2026-12-26T10:05:00.000Z'),
  };
}

function createHarness(options: { session?: PaymentSessionRecord | null; incrementResult?: boolean; language?: ReportLanguage } = {}) {
  const reportCrypto = createReportCryptoService(TEST_KEY_HEX);
  const encryptedPayload = reportCrypto.encrypt(REPORT_ID, createReport(options.language ?? ReportLanguage.PL));

  const paymentSessionRepo: PaymentSessionRepository = {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(options.session === undefined ? createPaidSession(0) : options.session),
    markPending: vi.fn(),
    markPaidIdempotent: vi.fn(),
    incrementPdfCount: vi.fn().mockResolvedValue(options.incrementResult ?? true),
    claimEmailSend: vi.fn(),
    rollbackEmailSend: vi.fn(),
  };

  const pdfReportService = { generatePdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.7\nreport')) };
  const service = createReportAccessService({
    paymentSessionRepo,
    paymentService: { verifyCheckoutSessionPaid: vi.fn() },
    reportCrypto,
    pdfReportService,
  });

  return { service, paymentSessionRepo, pdfReportService, encryptedPayload };
}

describe('ReportAccessService.exportPdf', () => {
  it('generates PDF in RAM, atomically increments count up to 10, and localizes filename', async () => {
    const pl = createHarness({ language: ReportLanguage.PL, session: createPaidSession(9) });
    const plRes = await pl.service.exportPdf({ reportId: REPORT_ID, encryptedPayload: pl.encryptedPayload });

    expect(plRes.filename).toBe('RentgenCV-Raport.pdf');
    expect(plRes.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pl.paymentSessionRepo.incrementPdfCount).toHaveBeenCalledWith(REPORT_ID, 10);

    const en = createHarness({ language: ReportLanguage.EN });
    const enRes = await en.service.exportPdf({ reportId: REPORT_ID, encryptedPayload: en.encryptedPayload });
    expect(enRes.filename).toBe('RentgenCV-Report.pdf');
  });

  it('rejects with 429 PDF_EXPORT_LIMIT_REACHED when limit 10 is already reached or lost race', async () => {
    const exhausted = createHarness({ session: createPaidSession(10) });
    await expect(exhausted.service.exportPdf({ reportId: REPORT_ID, encryptedPayload: exhausted.encryptedPayload })).rejects.toMatchObject({
      code: ErrorCode.PDF_EXPORT_LIMIT_REACHED,
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(exhausted.pdfReportService.generatePdf).not.toHaveBeenCalled();

    const raced = createHarness({ session: createPaidSession(9), incrementResult: false });
    await expect(raced.service.exportPdf({ reportId: REPORT_ID, encryptedPayload: raced.encryptedPayload })).rejects.toMatchObject({
      code: ErrorCode.PDF_EXPORT_LIMIT_REACHED,
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
    });
  });
});
