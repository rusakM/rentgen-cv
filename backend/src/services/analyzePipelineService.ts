import type {
  AnalysisErrorCode,
  AnalysisErrorEvent,
  FullAnalysisReport,
  ReportLanguage,
  TargetMarket,
} from '@shared/types';
import { AppError } from '../core/errors.js';
import type {
  AnalyzeJobInput,
  AnalyzePipelineDeps,
  AnalyzePipelineService,
} from '../models/analysis.js';
import { createPreview } from './reportCryptoService.js';

const ANALYSIS_ERROR_CODES: ReadonlySet<string> = new Set<AnalysisErrorCode>([
  'UNPARSABLE_PDF',
  'CORRUPTED_OR_ENCRYPTED_PDF',
  'CV_TOO_LONG',
  'AI_PROVIDER_TIMEOUT',
  'AI_ANALYSIS_FAILED',
]);

function mapErrorEvent(reportId: string, error: unknown): AnalysisErrorEvent {
  if (!(error instanceof AppError)) {
    return { reportId, code: 'AI_ANALYSIS_FAILED', message: 'Analysis failed unexpectedly' };
  }

  let code: AnalysisErrorCode = 'AI_ANALYSIS_FAILED';
  if (error.code === 'INVALID_FILE_FORMAT') {
    code = 'UNPARSABLE_PDF';
  } else if (ANALYSIS_ERROR_CODES.has(error.code)) {
    code = error.code as AnalysisErrorCode;
  }

  return error.meta !== undefined
    ? { reportId, code, message: error.message, meta: error.meta }
    : { reportId, code, message: error.message };
}

interface AnalyzeCvParams {
  reportId: string;
  cvText: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  jobDescription?: string;
}

/**
 * Builds the Zero-Storage background analysis pipeline:
 * PDF extraction -> IP quota increment -> Gemini ATS audit -> AES encryption & DB record.
 */
export function createAnalyzePipelineService(deps: AnalyzePipelineDeps): AnalyzePipelineService {
  async function extractCvText(reportId: string, pdfBuffer: Buffer): Promise<string> {
    deps.emitter.emitProgress({
      reportId,
      step: 'VALIDATING',
      progress: 15,
      message: 'Validating uploaded PDF structure',
    });
    deps.emitter.emitProgress({
      reportId,
      step: 'EXTRACTING',
      progress: 35,
      message: 'Extracting text layers from PDF',
    });

    const parsed = await deps.pdfParser.parse(pdfBuffer);
    return parsed.text;
  }

  async function analyzeCv(params: AnalyzeCvParams): Promise<FullAnalysisReport> {
    deps.emitter.emitProgress({
      reportId: params.reportId,
      step: 'AI_ANALYZING',
      progress: 65,
      message: 'Running ATS and recruiter AI audit',
    });

    const aiOutput = await deps.geminiAnalyzer.analyze({
      cvText: params.cvText,
      targetMarket: params.targetMarket,
      language: params.language,
      jobDescription: params.jobDescription,
    });

    deps.emitter.emitProgress({
      reportId: params.reportId,
      step: 'FINALIZING',
      progress: 90,
      message: 'Encrypting report payload',
    });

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

  return {
    async runAnalysis(job: AnalyzeJobInput): Promise<void> {
      try {
        const cvText = await extractCvText(job.reportId, job.pdfBuffer);
        await deps.rateLimiter.increment(job.clientIp);

        const fullReport = await analyzeCv({
          reportId: job.reportId,
          cvText,
          targetMarket: job.targetMarket,
          language: job.language,
          jobDescription: job.jobDescription?.trim() || undefined,
        });

        const encryptedPayload = deps.reportCrypto.encrypt(job.reportId, fullReport);
        await deps.paymentSessionRepo.create(job.reportId);

        deps.emitter.emitCompleted({
          reportId: job.reportId,
          preview: createPreview(fullReport),
          encryptedPayload,
        });
      } catch (error) {
        deps.emitter.emitError(mapErrorEvent(job.reportId, error));
      }
    },
  };
}
