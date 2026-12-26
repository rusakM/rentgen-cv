/**
 * Shared TypeScript DTO & payload contracts for RentgenCV (backend & frontend).
 * Pure type definitions only — domain enums live in `@shared/enums`.
 */
import type {
  AnalysisErrorCode,
  AnalysisStep,
  ErrorCode,
  HealthStatus,
  ReportLanguage,
  ServiceHealthState,
  TargetMarket,
} from '../enums/index.js';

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
  status: HealthStatus;
  postgres: ServiceHealthState;
  redis: ServiceHealthState;
}
