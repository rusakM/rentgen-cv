import type { ReportLanguage, TargetMarket } from '@shared/enums';
import type { PaymentSessionRepository } from '../repositories/paymentSessionRepository.js';
import type { PdfParserService } from '../services/pdfParserService.js';
import type { ReportCryptoService } from '../services/reportCryptoService.js';
import type { GeminiAnalyzerService } from './geminiAnalysis.js';
import type { RedisRateLimiter } from './security.js';
import type { AnalysisProgressEmitter } from './sockets.js';

/** Injectable dependencies required by the Zero-Storage analysis pipeline. */
export interface AnalyzePipelineDeps {
  pdfParser: PdfParserService;
  rateLimiter: RedisRateLimiter;
  geminiAnalyzer: GeminiAnalyzerService;
  paymentSessionRepo: PaymentSessionRepository;
  reportCrypto: ReportCryptoService;
  emitter: AnalysisProgressEmitter;
  now?: () => Date;
}

/** Input payload for executing a background CV analysis job in RAM. */
export interface AnalyzeJobInput {
  reportId: string;
  clientIp: string;
  pdfBuffer: Buffer;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  jobDescription?: string;
}

/** Orchestrates stateless PDF extraction, Gemini ATS evaluation, encryption, and session persistence. */
export interface AnalyzePipelineService {
  runAnalysis(job: AnalyzeJobInput): Promise<void>;
}

/** Validated multipart text fields accepted by `POST /api/v1/analyze`. */
export interface AnalyzeFormBody {
  targetMarket: TargetMarket;
  language: ReportLanguage;
  jobDescription?: string;
  socketId: string;
}
