import type { ReportLanguage } from '@shared/enums';

/** Localized headings and labels embedded inside generated ATS PDF reports. */
export interface PdfReportLabels {
  subtitle: string;
  generatedAt: string;
  targetMarket: string;
  overallScore: string;
  categoriesTitle: string;
  atsReadability: string;
  impactAndMetrics: string;
  keywordsMatch: string;
  structureAndFormatting: string;
  noJobDescriptionShort: string;
  noJobDescriptionNote: string;
  verdictTitle: string;
  criticalIssuesTitle: string;
  missingKeywordsTitle: string;
  bulletRewritesTitle: string;
  beforeLabel: string;
  afterLabel: string;
  reasonLabel: string;
  actionPlanTitle: string;
  emptyList: string;
}

/** Localized transactional email subject and body sections resolved from Tolgee cache. */
export interface EmailReportTemplates {
  subject: string;
  greeting: string;
  intro: string;
  scoreLine: string;
  footer: string;
}

/** Canonical per-language translation bundle matching Tolgee `{pl,en}.json` exports. */
export interface LanguageTranslationBundle {
  pdf: PdfReportLabels;
  email: EmailReportTemplates;
}

/** Optional configuration for `createTranslationService`. */
export interface TranslationServiceOptions {
  cacheDir?: string;
}

/** Resolves backend copy from gitignored Tolgee JSON exports with built-in safe defaults. */
export interface TranslationService {
  get(language: ReportLanguage, key: string, fallback?: string): Promise<string>;
  getPdfLabels(language: ReportLanguage): Promise<PdfReportLabels>;
  getEmailTemplates(language: ReportLanguage): Promise<EmailReportTemplates>;
}
