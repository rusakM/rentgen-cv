import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/errors.js';
import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { ReportAccessService } from '../../../models/reports.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createEmailApp(sendEmailMock?: ReportAccessService['sendEmail']) {
  const reportAccessService: ReportAccessService = {
    unlockReport: vi.fn(),
    exportPdf: vi.fn(),
    sendEmail: sendEmailMock ?? vi.fn().mockResolvedValue({ sent: true }),
  };

  const app = express();
  app.use(express.json());
  const router = Router();
  setupReportsRouting(router, { reportAccessService });
  app.use('/api/v1', router);
  app.use(errorHandler);

  return { app, reportAccessService };
}

describe('reportsController POST /api/v1/reports/send-email', () => {
  it('returns 200 { sent: true } on valid send-email payload', async () => {
    const { app, reportAccessService } = createEmailApp();

    const response = await request(app).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ sent: true });
    expect(reportAccessService.sendEmail).toHaveBeenCalledWith({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });
  });

  it('rejects invalid email address or over-254 character email with 400 VALIDATION_ERROR', async () => {
    const { app, reportAccessService } = createEmailApp();

    const badEmail = await request(app).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'not-an-email',
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.code).toBe('VALIDATION_ERROR');

    const tooLongEmail = await request(app).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: `${'a'.repeat(245)}@example.com`,
    });
    expect(tooLongEmail.status).toBe(400);
    expect(tooLongEmail.body.code).toBe('VALIDATION_ERROR');
    expect(reportAccessService.sendEmail).not.toHaveBeenCalled();
  });

  it('propagates 409 EMAIL_ALREADY_SENT and 502 EMAIL_DELIVERY_FAILED cleanly', async () => {
    const conflictApp = createEmailApp(
      vi.fn().mockRejectedValue(new AppError('EMAIL_ALREADY_SENT', 409, 'Email already sent')),
    );
    const conflictRes = await request(conflictApp.app).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('EMAIL_ALREADY_SENT');

    const smtpFailApp = createEmailApp(
      vi.fn().mockRejectedValue(new AppError('EMAIL_DELIVERY_FAILED', 502, 'SMTP error')),
    );
    const failRes = await request(smtpFailApp.app).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });
    expect(failRes.status).toBe(502);
    expect(failRes.body.code).toBe('EMAIL_DELIVERY_FAILED');
  });
});
