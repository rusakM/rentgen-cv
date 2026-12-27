import { ReportLanguage, TargetMarket } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

const { unlockReportMock, redisStoreMock } = vi.hoisted(() => ({
  unlockReportMock: vi.fn(),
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
    unlockReport: unlockReportMock,
    exportPdf: vi.fn(),
    sendEmail: vi.fn(),
  }),
}));

import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createReportsTestApp() {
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

describe('reportsController POST /api/v1/reports/unlock', () => {
  it('returns 200 { report } with no-store headers for a valid unlock request', async () => {
    unlockReportMock.mockResolvedValueOnce({
      report: {
        reportId: REPORT_ID,
        createdAt: '2026-12-26T10:00:00.000Z',
        targetMarket: TargetMarket.PL_EU,
        language: ReportLanguage.PL,
        atsParsable: true,
        hasJobDescription: false,
        overallScore: 80,
        categories: { atsReadability: 85, impactAndMetrics: 75, keywordsMatch: null, structureAndFormatting: 80 },
        summary: 'Solidne CV.',
        criticalIssues: ['Brak klauzuli RODO'],
        missingKeywords: [],
        bulletRewrites: [],
        actionPlan: ['Dodaj RODO'],
      },
    });

    const response = await request(createReportsTestApp()).post('/api/v1/reports/unlock').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.headers['cache-control']).toBe('no-store, no-cache, must-revalidate, private');
    expect(response.headers.pragma).toBe('no-cache');
    expect(response.headers.expires).toBe('0');
    expect(response.body.report.reportId).toBe(REPORT_ID);
    expect(unlockReportMock).toHaveBeenCalledWith({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
    });
  });
});
