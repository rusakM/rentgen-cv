import express, { Router } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import setupAnalysisRouting from '../../../controllers/analysisController.js';
import { errorHandler } from '../../../middlewares/errorHandler.js';
import type { AnalysisControllerDeps } from '../../../models/analysis.js';
import type { FetchFn, RateLimitRedisStore } from '../../../models/security.js';
import { createRedisRateLimiter } from '../../../services/redisRateLimiter.js';

function createTestApp(overrides: {
  rateCount?: string | null;
  turnstileSuccess?: boolean;
  pipelineRun?: ReturnType<typeof vi.fn>;
} = {}) {
  const store: RateLimitRedisStore = {
    get: vi.fn().mockResolvedValue(overrides.rateCount ?? null),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  };

  const fetchMock = vi.fn<FetchFn>().mockImplementation(async () =>
    new Response(JSON.stringify({ success: overrides.turnstileSuccess ?? true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

  const joinRoom = vi.fn();
  const runAnalysis = overrides.pipelineRun ?? vi.fn().mockResolvedValue(undefined);

  const deps: AnalysisControllerDeps = {
    rateLimiter: createRedisRateLimiter(store, { whitelist: [] }),
    turnstileOptions: { secretKey: 'test-secret', fetchFn: fetchMock },
    emitter: {
      joinRoom,
      emitProgress: vi.fn(),
      emitCompleted: vi.fn(),
      emitError: vi.fn(),
    },
    pipeline: { runAnalysis },
  };

  const app = express();
  app.set('trust proxy', 1);
  const router = Router();
  setupAnalysisRouting(router, deps);
  app.use('/api/v1', router);
  app.use(errorHandler);

  return { app, joinRoom, runAnalysis, fetchMock, store };
}

describe('analysisController POST /api/v1/analyze', () => {
  it('returns 202 { reportId }, attaches socket room, and schedules async analysis via setImmediate', async () => {
    const { app, joinRoom, runAnalysis } = createTestApp();

    const response = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('jobDescription', 'Senior Node.js Engineer')
      .field('socketId', 'socket-abc-123')
      .attach('cvFile', Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(202);
    expect(response.body.reportId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(joinRoom).toHaveBeenCalledWith('socket-abc-123', response.body.reportId);

    // Wait for setImmediate callback to execute.
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(runAnalysis).toHaveBeenCalledTimes(1);
    expect(runAnalysis.mock.calls[0]?.[0]).toMatchObject({
      reportId: response.body.reportId,
      targetMarket: 'PL_EU',
      language: 'PL',
      jobDescription: 'Senior Node.js Engineer',
    });
  });

  it('rejects files larger than 5 MB with 400 FILE_TOO_LARGE', async () => {
    const { app, runAnalysis } = createTestApp();
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 10, 0x20);
    oversizedBuffer.write('%PDF-1.7\n');

    const response = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('socketId', 'socket-abc-123')
      .attach('cvFile', oversizedBuffer, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('FILE_TOO_LARGE');
    expect(runAnalysis).not.toHaveBeenCalled();
  });

  it('rejects non-PDF MIME type and PDFs lacking %PDF- magic bytes with 400 INVALID_FILE_FORMAT', async () => {
    const { app, runAnalysis } = createTestApp();

    const badMime = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('not a pdf'), {
        filename: 'cv.png',
        contentType: 'image/png',
      });

    expect(badMime.status).toBe(400);
    expect(badMime.body.code).toBe('INVALID_FILE_FORMAT');

    const badMagic = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('NOT-A-PDF-HEADER'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });

    expect(badMagic.status).toBe(400);
    expect(badMagic.body.code).toBe('INVALID_FILE_FORMAT');
    expect(runAnalysis).not.toHaveBeenCalled();
  });

  it('rejects invalid Joi form fields with 400 VALIDATION_ERROR', async () => {
    const { app, runAnalysis } = createTestApp();

    const response = await request(app)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'UNKNOWN_MARKET')
      .field('language', 'PL')
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\nvalid-header'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(runAnalysis).not.toHaveBeenCalled();
  });

  it('blocks with 429 or 403 prior to Multer file upload', async () => {
    const { app: rateLimitedApp, fetchMock } = createTestApp({ rateCount: '3' });
    const rateResponse = await request(rateLimitedApp)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'valid-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\n'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      });

    expect(rateResponse.status).toBe(429);
    expect(rateResponse.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(fetchMock).not.toHaveBeenCalled();

    const { app: turnstileBlockedApp, runAnalysis } = createTestApp({ turnstileSuccess: false });
    const turnstileResponse = await request(turnstileBlockedApp)
      .post('/api/v1/analyze')
      .set('X-Turnstile-Token', 'bad-token')
      .field('targetMarket', 'PL_EU')
      .field('language', 'PL')
      .field('socketId', 'socket-1')
      .attach('cvFile', Buffer.from('%PDF-1.7\n'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      });

    expect(turnstileResponse.status).toBe(403);
    expect(turnstileResponse.body.code).toBe('TURNSTILE_FAILED');
    expect(runAnalysis).not.toHaveBeenCalled();
  });
});
