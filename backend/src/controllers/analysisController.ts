import crypto from 'node:crypto';
import type { AnalyzeResponse } from '@shared/types';
import type { Request, Response, Router } from 'express';
import { HttpStatus } from '../core/enums.js';
import { pdfUploadMiddleware, requireValidPdfBuffer } from '../middlewares/pdfUpload.js';
import { rateLimitAnalyzeBurstGuard, rateLimitAnalyzeGuard } from '../middlewares/rateLimitGuard.js';
import { noStoreHeaders } from '../middlewares/securityHeaders.js';
import { verifyTurnstileGuard } from '../middlewares/turnstileGuard.js';
import { validateAnalysisBody } from '../middlewares/validateBody.js';
import type { AnalyzeFormBody, AnalyzeJobInput } from '../models/analysis.js';
import { API_ROUTES } from '../routes.js';
import { getDefaultAnalyzePipelineService } from '../services/analyzePipelineService.js';
import { getAnalysisProgressEmitter } from '../sockets/index.js';

function swallowPipelineRejection(): void {
  // Pipeline catches and emits domain errors via Socket.io; suppress unhandled mock rejections.
}

function dispatchAnalysisJob(job: AnalyzeJobInput): void {
  void getDefaultAnalyzePipelineService().runAnalysis(job).catch(swallowPipelineRejection);
}

/** Handles `POST /api/v1/analyze` after pre-upload guards, PDF buffering, and Joi validation. */
export function handleAnalyze(req: Request, res: Response): void {
  const uploadedFile = req.file as Express.Multer.File;
  const pdfBuffer = uploadedFile.buffer;
  req.file = undefined;

  const body = req.body as AnalyzeFormBody;
  const reportId = crypto.randomUUID();
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

  getAnalysisProgressEmitter().joinRoom(body.socketId, reportId);

  const responsePayload: AnalyzeResponse = { reportId };
  res.status(HttpStatus.ACCEPTED).json(responsePayload);

  setImmediate(dispatchAnalysisJob, {
    reportId,
    clientIp,
    pdfBuffer,
    targetMarket: body.targetMarket,
    language: body.language,
    jobDescription: body.jobDescription?.trim() || undefined,
  });
}

/** Registers CV analysis endpoints onto the shared API router. */
export default function setupRouting(router: Router): void {
  router.post(API_ROUTES.analysis.analyze, noStoreHeaders, rateLimitAnalyzeBurstGuard, rateLimitAnalyzeGuard, verifyTurnstileGuard, pdfUploadMiddleware, requireValidPdfBuffer, validateAnalysisBody, handleAnalyze);
}
