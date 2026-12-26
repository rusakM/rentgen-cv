import { ErrorCode, ReportLanguage, TargetMarket } from '@shared/enums';
import express, { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '../../../core/enums.js';
import type { FetchFn } from '../../../models/security.js';

const { redisStoreMock, runAnalysisMock, joinRoomMock } = vi.hoisted(() => ({
  redisStoreMock: {
    get: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    incr: vi.fn<() => Promise<number>>().mockResolvedValue(1),
    expire: vi.fn<() => Promise<number>>().mockResolvedValue(1),
  },
  runAnalysisMock: vi.fn().mockResolvedValue(undefined),
  joinRoomMock: vi.fn(),
}));

vi.mock('../../../core/redisClient.js', () => ({
  getRedisClient: () => redisStoreMock,
  closeRedisClient: vi.fn(),
}));

vi.mock('../../../services/analyzePipelineService.js', () => ({
  getDefaultAnalyzePipelineService: () => ({ runAnalysis: runAnalysisMock }),
}));

vi.mock('../../../sockets/index.js', () => ({
  getAnalysisProgressEmitter: () => ({
    joinRoom: joinRoomMock,
    emitProgress: vi.fn(),
    emitCompleted: vi.fn(),
    emitError: vi.fn(),
  }),
}));

vi.mock('../../../core/env.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../core/env.js')>();
  return {
    ...actual,
    RateLimit: { WHITELIST: [] },
    Turnstile: { SECRET_KEY: 'test-turnstile-secret' },
  };
});

import setupAnalysisRouting from '../../../controllers/analysisController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';

function createAnalyzeTestApp() {
  const app = express();
  app.set('trust proxy', 1);
  const router = Router();
  setupAnalysisRouting(router);
  app.use('/api/v1', router);
  app.use(errorHandler);
  return app;
}

function mockTurnstileFetch(success = true) {
  const fetchMock = vi.fn<FetchFn>().mockImplementation(async () =>
    new Response(JSON.stringify({ success }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.clearAllMocks();
  redisStoreMock.get.mockResolvedValue(null);
  redisStoreMock.incr.mockResolvedValue(1);
});

describe('analysisController POST /api/v1/analyze', () => {
  it('returns 202 { reportId }, attaches socket room, and schedules async analysis via setImmediate', async () => {
    mockTurnstileFetch(true);
    const app = createAnalyzeTestApp();

    const response = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('jobDescription', 'Senior Node.js Engineer')
      .field('socketId', 'socket-abc-123')
      .attach('cvFile', Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj'), { filename: 'cv.pdf', contentType: 'application/pdf' });

    expect(response.status).toBe(HttpStatus.ACCEPTED);
    expect(response.body.reportId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(joinRoomMock).toHaveBeenCalledWith('socket-abc-123', response.body.reportId);

    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(runAnalysisMock).toHaveBeenCalledTimes(1);
    expect(runAnalysisMock.mock.calls[0]?.[0]).toMatchObject({
      reportId: response.body.reportId,
      targetMarket: TargetMarket.PL_EU,
      language: ReportLanguage.PL,
      jobDescription: 'Senior Node.js Engineer',
    });
  });

  it('rejects files > 5 MB (FILE_TOO_LARGE), wrong MIME / missing %PDF- (INVALID_FILE_FORMAT), and bad fields (VALIDATION_ERROR)', async () => {
    mockTurnstileFetch(true);
    const app = createAnalyzeTestApp();

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 10, 0x20);
    oversized.write('%PDF-1.7\n');
    const largeRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', oversized, { filename: 'huge.pdf', contentType: 'application/pdf' });
    expect(largeRes.status).toBe(HttpStatus.BAD_REQUEST);
    expect(largeRes.body.code).toBe(ErrorCode.FILE_TOO_LARGE);

    const badMimeRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('not a pdf'), { filename: 'cv.png', contentType: 'image/png' });
    expect(badMimeRes.status).toBe(HttpStatus.BAD_REQUEST);
    expect(badMimeRes.body.code).toBe(ErrorCode.INVALID_FILE_FORMAT);

    const badMagicRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('NOT-A-PDF'), { filename: 'fake.pdf', contentType: 'application/pdf' });
    expect(badMagicRes.status).toBe(HttpStatus.BAD_REQUEST);
    expect(badMagicRes.body.code).toBe(ErrorCode.INVALID_FILE_FORMAT);

    const badFieldRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'UNKNOWN_MARKET')
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\nvalid'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(badFieldRes.status).toBe(HttpStatus.BAD_REQUEST);
    expect(badFieldRes.body.code).toBe(ErrorCode.VALIDATION_ERROR);
    expect(runAnalysisMock).not.toHaveBeenCalled();
  });

  it('blocks with 429 (burst or daily limit) or 403 prior to Multer file upload', async () => {
    const fetchMock = mockTurnstileFetch(true);
    const app = createAnalyzeTestApp();

    redisStoreMock.incr.mockResolvedValueOnce(11);
    const burstRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\n'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(burstRes.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(burstRes.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(fetchMock).not.toHaveBeenCalled();

    redisStoreMock.get.mockResolvedValueOnce('3');
    const rateRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\n'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(rateRes.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(rateRes.body.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(fetchMock).not.toHaveBeenCalled();

    mockTurnstileFetch(false);
    const turnstileRes = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'bad-token')
      .field('targetMarket', TargetMarket.PL_EU)
      .field('language', ReportLanguage.PL)
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\n'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(turnstileRes.status).toBe(HttpStatus.FORBIDDEN);
    expect(turnstileRes.body.code).toBe(ErrorCode.TURNSTILE_FAILED);
    expect(runAnalysisMock).not.toHaveBeenCalled();
  });
});
