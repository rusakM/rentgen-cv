import { type AnalysisErrorCode, AnalysisStep, ErrorCode, type ReportLanguage, type TargetMarket } from '@shared/enums';
import type { AnalysisErrorEvent, FullAnalysisReport } from '@shared/types';
import { getRedisClient } from '../core/redisClient.js';
import { AppError } from '../core/errors.js';
import { getSharedPgPool } from '../db/healthCheck.js';
import type { AnalyzeJobInput, AnalyzePipelineDeps, AnalyzePipelineService } from '../models/analysis.js';
import { createPaymentSessionRepository } from '../repositories/paymentSessionRepository.js';
import { getAnalysisProgressEmitter } from '../sockets/index.js';
import { createGeminiAnalyzerService } from './geminiAnalyzerService.js';
import { createPdfParserService } from './pdfParserService.js';
import { createRedisRateLimiter } from './redisRateLimiter.js';
import { createPreview, createReportCryptoService } from './reportCryptoService.js';

const ANALYSIS_ERROR_CODES: ReadonlySet<string> = new Set<AnalysisErrorCode>([
  ErrorCode.UNPARSABLE_PDF,
  ErrorCode.CORRUPTED_OR_ENCRYPTED_PDF,
  ErrorCode.CV_TOO_LONG,
  ErrorCode.AI_PROVIDER_TIMEOUT,
  ErrorCode.AI_ANALYSIS_FAILED,
]);

let cachedDefaultPipeline: AnalyzePipelineService | null = null;

interface AnalyzeCvParams {
  reportId: string;
  cvText: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  jobDescription?: string;
}

function mapErrorEvent(reportId: string, error: unknown): AnalysisErrorEvent {
  if (!(error instanceof AppError)) {
    return { reportId, code: ErrorCode.AI_ANALYSIS_FAILED, message: 'Analysis failed unexpectedly' };
  }

  let code: AnalysisErrorCode = ErrorCode.AI_ANALYSIS_FAILED;
  if (error.code === ErrorCode.INVALID_FILE_FORMAT) {
    code = ErrorCode.UNPARSABLE_PDF;
  } else if (ANALYSIS_ERROR_CODES.has(error.code)) {
    code = error.code as AnalysisErrorCode;
  }

  return error.meta !== undefined ? { reportId, code, message: error.message, meta: error.meta } : { reportId, code, message: error.message };
}

async function extractCvText(deps: AnalyzePipelineDeps, reportId: string, pdfBuffer: Buffer): Promise<string> {
  deps.emitter.emitProgress({ reportId, step: AnalysisStep.VALIDATING, progress: 15, message: 'Validating uploaded PDF structure' });
  deps.emitter.emitProgress({ reportId, step: AnalysisStep.EXTRACTING, progress: 35, message: 'Extracting text layers from PDF' });

  const parsed = await deps.pdfParser.parse(pdfBuffer);
  return parsed.text;
}

async function analyzeCv(deps: AnalyzePipelineDeps, params: AnalyzeCvParams): Promise<FullAnalysisReport> {
  deps.emitter.emitProgress({ reportId: params.reportId, step: AnalysisStep.AI_ANALYZING, progress: 65, message: 'Running ATS and recruiter AI audit' });

  const aiOutput = await deps.geminiAnalyzer.analyze({
    cvText: params.cvText,
    targetMarket: params.targetMarket,
    language: params.language,
    jobDescription: params.jobDescription,
  });

  deps.emitter.emitProgress({ reportId: params.reportId, step: AnalysisStep.FINALIZING, progress: 90, message: 'Encrypting report payload' });

  const createdAt = (deps.now ? deps.now() : new Date()).toISOString();
  return {
    reportId: params.reportId,
    createdAt,
    targetMarket: params.targetMarket,
    language: params.language,
    atsParsable: true,
    hasJobDescription: Boolean(params.jobDescription),
    ...aiOutput,
  };
}

async function executeAnalysisJob(deps: AnalyzePipelineDeps, job: AnalyzeJobInput): Promise<void> {
  try {
    const cvText = await extractCvText(deps, job.reportId, job.pdfBuffer);
    await deps.rateLimiter.increment(job.clientIp);

    const fullReport = await analyzeCv(deps, {
      reportId: job.reportId,
      cvText,
      targetMarket: job.targetMarket,
      language: job.language,
      jobDescription: job.jobDescription?.trim() || undefined,
    });

    const encryptedPayload = deps.reportCrypto.encrypt(job.reportId, fullReport);
    await deps.paymentSessionRepo.create(job.reportId);

    deps.emitter.emitCompleted({ reportId: job.reportId, preview: createPreview(fullReport), encryptedPayload });
  } catch (error) {
    deps.emitter.emitError(mapErrorEvent(job.reportId, error));
  }
}

/** Builds the Zero-Storage background analysis pipeline. */
export function createAnalyzePipelineService(deps: AnalyzePipelineDeps): AnalyzePipelineService {
  return {
    runAnalysis: (job: AnalyzeJobInput): Promise<void> => executeAnalysisJob(deps, job),
  };
}

/** Lazily constructs and shares the default `AnalyzePipelineService` instance. */
export function getDefaultAnalyzePipelineService(): AnalyzePipelineService {
  if (!cachedDefaultPipeline) {
    cachedDefaultPipeline = createAnalyzePipelineService({
      pdfParser: createPdfParserService(),
      rateLimiter: createRedisRateLimiter(getRedisClient()),
      geminiAnalyzer: createGeminiAnalyzerService(),
      paymentSessionRepo: createPaymentSessionRepository(getSharedPgPool()),
      reportCrypto: createReportCryptoService(),
      emitter: getAnalysisProgressEmitter(),
    });
  }

  return cachedDefaultPipeline;
}
