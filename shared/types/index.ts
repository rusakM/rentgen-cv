/**
 * Shared TypeScript contracts for RentgenCV (backend & frontend).
 * Pure type definitions only — no runtime code or external dependencies.
 */

export type TargetMarket = 'PL_EU' | 'US_UK_GLOBAL';
export type ReportLanguage = 'PL' | 'EN';
export type AnalysisStep = 'VALIDATING' | 'EXTRACTING' | 'AI_ANALYZING' | 'FINALIZING';
export type PaymentStatus = 'UNPAID' | 'PENDING' | 'PAID';

export type AnalysisErrorCode =
  | 'UNPARSABLE_PDF'
  | 'CORRUPTED_OR_ENCRYPTED_PDF'
  | 'CV_TOO_LONG'
  | 'AI_PROVIDER_TIMEOUT'
  | 'AI_ANALYSIS_FAILED';

export type HttpErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_FILE_FORMAT'
  | 'FILE_TOO_LARGE'
  | 'TURNSTILE_FAILED'
  | 'RATE_LIMIT_EXCEEDED'
  | 'REPORT_NOT_FOUND'
  | 'ALREADY_PAID'
  | 'REPORT_NOT_PAID'
  | 'INVALID_ENCRYPTED_PAYLOAD'
  | 'DECRYPTION_FAILED'
  | 'PDF_EXPORT_LIMIT_REACHED'
  | 'EMAIL_ALREADY_SENT'
  | 'EMAIL_DELIVERY_FAILED'
  | 'STRIPE_ERROR'
  | 'INVALID_WEBHOOK_SIGNATURE'
  | 'INTERNAL_ERROR';

export type ErrorCode = AnalysisErrorCode | HttpErrorCode;

export interface ApiErrorResponse {
  code: ErrorCode;
  message: string;
  meta?: Record<string, unknown>;
}

export interface BulletRewrite {
  original: string;
  improved: string;
  reason: string;
}

export interface ReportCategories {
  atsReadability: number;
  impactAndMetrics: number;
  keywordsMatch: number | null;
  structureAndFormatting: number;
}

export interface GeminiAnalysisOutput {
  overallScore: number;
  categories: ReportCategories;
  summary: string;
  criticalIssues: string[];
  missingKeywords: string[];
  bulletRewrites: BulletRewrite[];
  actionPlan: string[];
}

export interface FullAnalysisReport extends GeminiAnalysisOutput {
  reportId: string;
  createdAt: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  atsParsable: boolean;
  hasJobDescription: boolean;
}

export interface AnalysisReportPreview {
  reportId: string;
  createdAt: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  atsParsable: boolean;
  hasJobDescription: boolean;
  overallScore: number;
  summary: string;
  criticalIssues: string[];
  totalCriticalIssuesCount: number;
  totalBulletRewritesCount: number;
  totalMissingKeywordsCount: number;
}

export interface LocalStoredReport {
  reportId: string;
  preview: AnalysisReportPreview;
  encryptedPayload: string;
  fullReport?: FullAnalysisReport;
  emailSent?: boolean;
}

export interface AnalysisJoinPayload {
  reportId: string;
}

export interface AnalysisProgressEvent {
  reportId: string;
  step: AnalysisStep;
  progress: number;
  message: string;
}

export interface AnalysisCompletedEvent {
  reportId: string;
  preview: AnalysisReportPreview;
  encryptedPayload: string;
}

export interface AnalysisErrorEvent {
  reportId: string;
  code: AnalysisErrorCode;
  message: string;
  meta?: Record<string, unknown>;
}

export interface AnalyzeResponse {
  reportId: string;
}

export interface CheckoutRequest {
  reportId: string;
}

export interface CheckoutResponse {
  checkoutUrl: string;
}

export interface UnlockReportRequest {
  reportId: string;
  encryptedPayload: string;
}

export interface UnlockReportResponse {
  report: FullAnalysisReport;
}

export interface ExportPdfRequest {
  reportId: string;
  encryptedPayload: string;
}

export interface SendEmailRequest {
  reportId: string;
  encryptedPayload: string;
  email: string;
}

export interface SendEmailResponse {
  sent: boolean;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  postgres: 'up' | 'down';
  redis: 'up' | 'down';
}
