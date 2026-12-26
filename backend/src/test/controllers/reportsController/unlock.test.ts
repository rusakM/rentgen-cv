import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { ReportAccessService } from '../../../models/reports.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createReportsTestApp(unlockMock?: ReportAccessService['unlockReport']) {
  const reportAccessService: ReportAccessService = {
    sendEmail: vi.fn(),
    exportPdf: vi.fn(),
    unlockReport:
      unlockMock ??
      vi.fn().mockResolvedValue({
        report: {
          reportId: REPORT_ID,
          createdAt: '2026-12-26T10:00:00.000Z',
          targetMarket: 'PL_EU',
          language: 'PL',
          atsParsable: true,
          hasJobDescription: false,
          overallScore: 80,
          categories: {
            atsReadability: 85,
            impactAndMetrics: 75,
            keywordsMatch: null,
            structureAndFormatting: 80,
          },
          summary: 'Solidne CV.',
          criticalIssues: ['Brak klauzuli RODO'],
          missingKeywords: [],
          bulletRewrites: [],
          actionPlan: ['Dodaj RODO'],
        },
      }),
  };

  const app = express();
  app.use(express.json());
  const router = Router();
  setupReportsRouting(router, { reportAccessService });
  app.use('/api/v1', router);
  app.use(errorHandler);

  return { app, reportAccessService };
}

describe('reportsController POST /api/v1/reports/unlock', () => {
  it('returns 200 { report } for a valid paid report unlock request', async () => {
    const { app, reportAccessService } = createReportsTestApp();

    const response = await request(app).post('/api/v1/reports/unlock').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(response.status).toBe(200);
    expect(response.body.report.reportId).toBe(REPORT_ID);
    expect(reportAccessService.unlockReport).toHaveBeenCalledWith({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
  });

  it('returns 400 VALIDATION_ERROR on invalid UUID v4 or missing encryptedPayload', async () => {
    const { app, reportAccessService } = createReportsTestApp();

    const badUuid = await request(app).post('/api/v1/reports/unlock').send({
      reportId: 'invalid-uuid',
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(badUuid.status).toBe(400);
    expect(badUuid.body.code).toBe('VALIDATION_ERROR');

    const missingPayload = await request(app).post('/api/v1/reports/unlock').send({
      reportId: REPORT_ID,
    });

    expect(missingPayload.status).toBe(400);
    expect(missingPayload.body.code).toBe('VALIDATION_ERROR');
    expect(reportAccessService.unlockReport).not.toHaveBeenCalled();
  });

  it('propagates domain errors such as 403 REPORT_NOT_PAID, 404 REPORT_NOT_FOUND, and 403 DECRYPTION_FAILED', async () => {
    const notPaidApp = createReportsTestApp(
      vi.fn().mockRejectedValue(new AppError('REPORT_NOT_PAID', 403, 'Payment required')),
    );
    const notPaidRes = await request(notPaidApp.app).post('/api/v1/reports/unlock').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
    expect(notPaidRes.status).toBe(403);
    expect(notPaidRes.body.code).toBe('REPORT_NOT_PAID');

    const decryptFailedApp = createReportsTestApp(
      vi.fn().mockRejectedValue(new AppError('DECRYPTION_FAILED', 403, 'Invalid ciphertext')),
    );
    const decryptRes = await request(decryptFailedApp.app).post('/api/v1/reports/unlock').send({
      reportId: REPORT_ID,
      encryptedPayload: 'tampered.tag.cipher',
    });
    expect(decryptRes.status).toBe(403);
    expect(decryptRes.body.code).toBe('DECRYPTION_FAILED');
  });
});
