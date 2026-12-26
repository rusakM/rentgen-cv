import crypto from 'node:crypto';
import type { AnalyzeResponse } from '@shared/types';
import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { AppError } from '../core/errors.js';
import { getRedisClient } from '../core/redisClient.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import { pdfUploadMiddleware } from '../middlewares/pdfUpload.js';
import { createRateLimitGuard } from '../middlewares/rateLimitGuard.js';
import { createTurnstileGuard } from '../middlewares/turnstileGuard.js';
import type { AnalysisControllerDeps } from '../models/analysis.js';
import { createPaymentSessionRepository } from '../repositories/paymentSessionRepository.js';
import { API_ROUTES } from '../routes.js';
import { analyzeBodySchema } from '../schemas/analysisSchema.js';
import { createAnalyzePipelineService } from '../services/analyzePipelineService.js';
import { createGeminiAnalyzerService } from '../services/geminiAnalyzerService.js';
import {
  createPdfParserService,
  hasPdfMagicBytes,
} from '../services/pdfParserService.js';
import { createRedisRateLimiter } from '../services/redisRateLimiter.js';
import { createReportCryptoService } from '../services/reportCryptoService.js';
import { getAnalysisProgressEmitter } from '../sockets/index.js';

let cachedDefaultDeps: AnalysisControllerDeps | null = null;

function getDefaultDeps(): AnalysisControllerDeps {
  if (!cachedDefaultDeps) {
    const rateLimiter = createRedisRateLimiter(getRedisClient());
    const emitter = getAnalysisProgressEmitter();

    cachedDefaultDeps = {
      rateLimiter,
      emitter,
      pipeline: createAnalyzePipelineService({
        pdfParser: createPdfParserService(),
        rateLimiter,
        geminiAnalyzer: createGeminiAnalyzerService(),
        paymentSessionRepo: createPaymentSessionRepository(getSharedPgPool()),
        reportCrypto: createReportCryptoService(),
        emitter,
      }),
    };
  }

  return cachedDefaultDeps;
}

/** Registers analysis endpoints on the shared API router. */
export default function setupRouting(
  router: Router,
  deps?: AnalysisControllerDeps,
): void {
  let rateLimitGuard: RequestHandler | null = null;
  let turnstileGuard: RequestHandler | null = null;

  function checkRateLimit(req: Request, res: Response, next: NextFunction): void {
    const activeDeps = deps ?? getDefaultDeps();
    rateLimitGuard ??= createRateLimitGuard(activeDeps.rateLimiter);
    rateLimitGuard(req, res, next);
  }

  function checkTurnstile(req: Request, res: Response, next: NextFunction): void {
    turnstileGuard ??= createTurnstileGuard(deps?.turnstileOptions);
    turnstileGuard(req, res, next);
  }

  function handleAnalyze(req: Request, res: Response, next: NextFunction): void {
    const uploadedFile = req.file;
    if (!uploadedFile || !Buffer.isBuffer(uploadedFile.buffer) || uploadedFile.buffer.length === 0) {
      next(new AppError('VALIDATION_ERROR', 400, 'CV PDF file is required'));
      return;
    }

    if (!hasPdfMagicBytes(uploadedFile.buffer)) {
      req.file = undefined;
      next(new AppError('INVALID_FILE_FORMAT', 400, 'File must be a valid PDF'));
      return;
    }

    const { error, value } = analyzeBodySchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    if (error || !value) {
      req.file = undefined;
      next(new AppError('VALIDATION_ERROR', 400, error?.details[0]?.message ?? 'Invalid analysis request fields'));
      return;
    }

    const pdfBuffer = uploadedFile.buffer;
    req.file = undefined;

    const activeDeps = deps ?? getDefaultDeps();
    const reportId = crypto.randomUUID();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    activeDeps.emitter.joinRoom(value.socketId, reportId);

    const responsePayload: AnalyzeResponse = { reportId };
    res.status(202).json(responsePayload);

    function runBackgroundJob(): void {
      void activeDeps.pipeline
        .runAnalysis({
          reportId,
          clientIp,
          pdfBuffer,
          targetMarket: value.targetMarket,
          language: value.language,
          jobDescription: value.jobDescription?.trim() || undefined,
        })
        .catch(() => {
          // Pipeline handles and emits Socket.io error events; swallow unexpected mock rejections.
        });
    }

    setImmediate(runBackgroundJob);
  }

  router.post(
    API_ROUTES.analysis.analyze,
    checkRateLimit,
    checkTurnstile,
    pdfUploadMiddleware,
    handleAnalyze,
  );
}
