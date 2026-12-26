import { ErrorCode } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

const { exportPdfMock, redisStoreMock } = vi.hoisted(() => ({
  exportPdfMock: vi.fn(),
  redisStoreMock: {
    get: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    incr: vi.fn<() => Promise<number>>().mockResolvedValue(1),
    expire: vi.fn<() => Promise<number>>().mockResolvedValue(1),
  },
}));

vi.mock('../../../core/redisClient.js', () => ({
  getRedisClient: () => redisStoreMock,
  closeRedisClient: vi.fn(),
}));

vi.mock('../../../services/reportAccessService.js', () => ({
  getDefaultReportAccessService: () => ({
    unlockReport: vi.fn(),
    exportPdf: exportPdfMock,
    sendEmail: vi.fn(),
  }),
}));

import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createExportApp() {
  const app = express();
  app.use(express.json());
  const router = Router();
  setupReportsRouting(router);
  app.use('/api/v1', router);
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  redisStoreMock.incr.mockResolvedValue(1);
});

describe('reportsController POST /api/v1/reports/export-pdf', () => {
  it('returns 200 application/pdf with localized attachment filename and no-store headers', async () => {
    exportPdfMock.mockResolvedValueOnce({
      buffer: Buffer.from('%PDF-1.7\nenglish-report'),
      filename: 'RentgenCV-Report.pdf',
    });

    const response = await request(createExportApp()).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toBe('attachment; filename="RentgenCV-Report.pdf"');
    expect((response.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('rejects requests exceeding per-IP PDF export rate limit with 429 RATE_LIMIT_EXCEEDED', async () => {
    redisStoreMock.incr.mockResolvedValueOnce(21);

    const response = await request(createExportApp()).post('/api/v1/reports/export-pdf').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(exportPdfMock).not.toHaveBeenCalled();
  });
});
