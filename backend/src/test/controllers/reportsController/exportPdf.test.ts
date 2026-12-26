import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { ReportAccessService } from '../../../models/reports.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createExportApp(exportPdfMock?: ReportAccessService['exportPdf']) {
  const reportAccessService: ReportAccessService = {
    sendEmail: vi.fn(),
    unlockReport: vi.fn(),
    exportPdf:
      exportPdfMock ??
      vi.fn().mockResolvedValue({
        buffer: Buffer.from('%PDF-1.7\nrendered-report'),
        filename: 'RentgenCV-Raport.pdf',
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

describe('reportsController POST /api/v1/reports/export-pdf', () => {
  it('returns 200 application/pdf with localized attachment filename', async () => {
    const { app, reportAccessService } = createExportApp(
      vi.fn().mockResolvedValue({
        buffer: Buffer.from('%PDF-1.7\nenglish-report'),
        filename: 'RentgenCV-Report.pdf',
      }),
    );

    const response = await request(app).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="RentgenCV-Report.pdf"',
    );
    expect(Buffer.isBuffer(response.body)).toBe(true);
    expect((response.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(reportAccessService.exportPdf).toHaveBeenCalledWith({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
  });

  it('rejects invalid input with 400 VALIDATION_ERROR', async () => {
    const { app, reportAccessService } = createExportApp();

    const response = await request(app).post('/api/v1/reports/export-pdf').send({
      reportId: 'not-a-uuid',
      encryptedPayload: '',
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(reportAccessService.exportPdf).not.toHaveBeenCalled();
  });

  it('returns 404 REPORT_NOT_FOUND, 403 REPORT_NOT_PAID, and 429 PDF_EXPORT_LIMIT_REACHED', async () => {
    const notFoundApp = createExportApp(
      vi.fn().mockRejectedValue(new AppError('REPORT_NOT_FOUND', 404, 'Not found')),
    );
    const notFoundRes = await request(notFoundApp.app).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.code).toBe('REPORT_NOT_FOUND');

    const unpaidApp = createExportApp(
      vi.fn().mockRejectedValue(new AppError('REPORT_NOT_PAID', 403, 'Not paid')),
    );
    const unpaidRes = await request(unpaidApp.app).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
    expect(unpaidRes.status).toBe(403);
    expect(unpaidRes.body.code).toBe('REPORT_NOT_PAID');

    const limitApp = createExportApp(
      vi.fn().mockRejectedValue(new AppError('PDF_EXPORT_LIMIT_REACHED', 429, 'Limit reached')),
    );
    const limitRes = await request(limitApp.app).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
    expect(limitRes.status).toBe(429);
    expect(limitRes.body.code).toBe('PDF_EXPORT_LIMIT_REACHED');
  });
});
