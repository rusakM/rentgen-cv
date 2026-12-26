import { ErrorCode, ReportLanguage, TargetMarket } from '@shared/enums';
import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import type { EmailTransporter } from '../../../models/reports.js';
import { createEmailService } from '../../../services/emailService.js';
import { createTranslationService } from '../../../services/translationService.js';

function createReport(language: ReportLanguage = ReportLanguage.PL): FullAnalysisReport {
  return {
    reportId: '11111111-1111-4111-8111-111111111111',
    createdAt: '2026-12-26T10:30:00.000Z',
    targetMarket: TargetMarket.PL_EU,
    language,
    atsParsable: true,
    hasJobDescription: true,
    overallScore: 83,
    categories: { atsReadability: 90, impactAndMetrics: 78, keywordsMatch: 80, structureAndFormatting: 84 },
    summary: 'Mocny profil.',
    criticalIssues: ['Brak klauzuli RODO'],
    missingKeywords: ['Docker'],
    bulletRewrites: [],
    actionPlan: ['Dodaj RODO'],
  };
}

describe('EmailService.sendReportEmail', () => {
  it('sends localized PL and EN email with PDF buffer attachment via SMTP transporter', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'msg-1' });
    const transporter: EmailTransporter = { sendMail };
    const service = createEmailService({
      transporter,
      fromAddress: 'RentgenCV <no-reply@rentgencv.pl>',
      translations: createTranslationService({ cacheDir: '/tmp/nonexistent-tolgee-cache' }),
    });

    const pdfBuffer = Buffer.from('%PDF-1.7\nreport-bytes');

    await service.sendReportEmail({ recipientEmail: 'candidate@example.com', report: createReport(ReportLanguage.PL), pdfBuffer });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const plCall = sendMail.mock.calls[0]?.[0];
    expect(plCall).toMatchObject({ from: 'RentgenCV <no-reply@rentgencv.pl>', to: 'candidate@example.com' });
    expect(plCall.subject).toContain('RentgenCV');
    expect(plCall.text).toContain('83/100');
    expect(plCall.attachments).toEqual([{ filename: 'RentgenCV-Raport.pdf', content: pdfBuffer, contentType: 'application/pdf' }]);

    await service.sendReportEmail({ recipientEmail: 'candidate@example.com', report: createReport(ReportLanguage.EN), pdfBuffer });
    const enCall = sendMail.mock.calls[1]?.[0];
    expect(enCall.attachments[0]?.filename).toBe('RentgenCV-Report.pdf');
    expect(enCall.subject).toContain('Report');
  });

  it('maps SMTP failures to 502 EMAIL_DELIVERY_FAILED without leaking recipient email in error', async () => {
    const transporter: EmailTransporter = {
      sendMail: vi.fn().mockRejectedValue(new Error('550 Mailbox unavailable for secret-user@example.com')),
    };
    const service = createEmailService({
      transporter,
      fromAddress: 'RentgenCV <no-reply@rentgencv.pl>',
      translations: createTranslationService({ cacheDir: '/tmp/nonexistent-tolgee-cache' }),
    });

    try {
      await service.sendReportEmail({ recipientEmail: 'secret-user@example.com', report: createReport(ReportLanguage.PL), pdfBuffer: Buffer.from('%PDF-1.7') });
      expect.unreachable('Expected EMAIL_DELIVERY_FAILED');
    } catch (error) {
      expect(error).toMatchObject({ code: ErrorCode.EMAIL_DELIVERY_FAILED, statusCode: HttpStatus.BAD_GATEWAY });
      expect((error as Error).message).not.toContain('secret-user@example.com');
    }
  });
});
