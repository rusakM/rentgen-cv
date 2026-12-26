import { ErrorCode } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';

const { sendEmailMock, redisStoreMock } = vi.hoisted(() => ({
  sendEmailMock: vi.fn(),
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
    exportPdf: vi.fn(),
    sendEmail: sendEmailMock,
  }),
}));

import setupReportsRouting from '../../../controllers/reportsController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

function createEmailApp() {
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

describe('reportsController POST /api/v1/reports/send-email', () => {
  it('returns 200 { sent: true } on valid send-email payload', async () => {
    sendEmailMock.mockResolvedValueOnce({ sent: true });

    const response = await request(createEmailApp()).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body).toEqual({ sent: true });
    expect(sendEmailMock).toHaveBeenCalledWith({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });
  });

  it('rejects requests exceeding per-IP email rate limit with 429 RATE_LIMIT_EXCEEDED', async () => {
    redisStoreMock.incr.mockResolvedValueOnce(11);

    const response = await request(createEmailApp()).post('/api/v1/reports/send-email').send({
      reportId: REPORT_ID,
      encryptedPayload: 'iv.tag.cipher',
      email: 'user@example.com',
    });

    expect(response.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});
