import path from 'node:path';
import { ReportLanguage } from '@shared/enums';
import type { BulletRewrite, FullAnalysisReport } from '@shared/types';
import pdfmake from 'pdfmake';
import RobotoFonts from 'pdfmake/fonts/Roboto.js';
import type { Content, CustomTableLayout, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { PdfReportService, PdfReportServiceDeps } from '../models/reports.js';
import type { PdfReportLabels } from '../models/translations.js';
import { getDefaultTranslationService } from './translationService.js';

let pdfMakeConfigured = false;
let cachedDefaultPdfReportService: PdfReportService | null = null;

function isAllowedFontPath(allowedFonts: ReadonlySet<string>, filePath: string): boolean {
  return allowedFonts.has(path.resolve(filePath));
}

function disallowUrlAccess(): boolean {
  return false;
}

function ensurePdfMakeConfigured(): void {
  if (pdfMakeConfigured) {
    return;
  }

  const allowedFonts = new Set(Object.values(RobotoFonts.Roboto ?? {}).map((fontPath) => path.resolve(fontPath)));

  pdfmake.addFonts(RobotoFonts);
  pdfmake.setUrlAccessPolicy(disallowUrlAccess);
  pdfmake.setLocalAccessPolicy((filePath: string): boolean => isAllowedFontPath(allowedFonts, filePath));
  pdfMakeConfigured = true;
}

async function renderPdfBuffer(docDefinition: TDocumentDefinitions): Promise<Buffer> {
  ensurePdfMakeConfigured();
  return pdfmake.createPdf(docDefinition).getBuffer();
}

function scoreColor(score: number): string {
  if (score >= 75) {
    return '#16A34A';
  }
  if (score >= 50) {
    return '#D97706';
  }
  return '#DC2626';
}

function formatDateLabel(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return `${date.toISOString().slice(0, 10)} UTC`;
}

function buildCategoryRows(report: FullAnalysisReport, labels: PdfReportLabels): TableCell[][] {
  const keywordsValue = report.categories.keywordsMatch !== null ? `${report.categories.keywordsMatch} / 100` : labels.noJobDescriptionShort;

  return [
    [{ text: labels.atsReadability, bold: true }, { text: `${report.categories.atsReadability} / 100`, alignment: 'right' }],
    [{ text: labels.impactAndMetrics, bold: true }, { text: `${report.categories.impactAndMetrics} / 100`, alignment: 'right' }],
    [{ text: labels.keywordsMatch, bold: true }, { text: keywordsValue, alignment: 'right' }],
    [{ text: labels.structureAndFormatting, bold: true }, { text: `${report.categories.structureAndFormatting} / 100`, alignment: 'right' }],
  ];
}

const REWRITE_CARD_LAYOUT: CustomTableLayout = {
  hLineColor: () => '#E2E8F0',
  vLineColor: () => '#E2E8F0',
  paddingLeft: () => 8,
  paddingRight: () => 8,
  paddingTop: () => 6,
  paddingBottom: () => 6,
};

function buildRewriteCard(item: BulletRewrite, labels: PdfReportLabels): Content {
  return {
    margin: [0, 0, 0, 8],
    table: {
      widths: ['*'],
      body: [
        [
          {
            fillColor: '#F8FAFC',
            stack: [
              { text: `${labels.beforeLabel} ${item.original}`, color: '#64748B', margin: [0, 0, 0, 3] },
              { text: `${labels.afterLabel} ${item.improved}`, bold: true, color: '#0F172A', margin: [0, 0, 0, 3] },
              { text: `${labels.reasonLabel} ${item.reason}`, italics: true, color: '#334155', fontSize: 9 },
            ],
          },
        ],
      ],
    },
    layout: REWRITE_CARD_LAYOUT,
  };
}

function buildRewriteBlocks(rewrites: readonly BulletRewrite[], labels: PdfReportLabels): Content[] {
  if (rewrites.length === 0) {
    return [{ text: labels.emptyList, style: 'muted' }];
  }

  return rewrites.map((item) => buildRewriteCard(item, labels));
}

function buildReportDocDefinition(report: FullAnalysisReport, labels: PdfReportLabels): TDocumentDefinitions {
  const keywordsSection: Content[] = !report.hasJobDescription
    ? [{ text: labels.noJobDescriptionNote, style: 'muted' }]
    : report.missingKeywords.length > 0
      ? [{ ul: [...report.missingKeywords] }]
      : [{ text: labels.emptyList, style: 'muted' }];

  return {
    pageSize: 'A4',
    pageMargins: [36, 36, 36, 40],
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#0F172A', lineHeight: 1.35 },
    styles: {
      brand: { fontSize: 18, bold: true, color: '#2563EB' },
      subtitle: { fontSize: 9, color: '#475569' },
      sectionTitle: { fontSize: 12, bold: true, color: '#0F172A', margin: [0, 14, 0, 6] },
      muted: { fontSize: 9.5, italics: true, color: '#64748B' },
    },
    content: [
      {
        columns: [
          {
            width: '*',
            stack: [
              { text: 'RentgenCV', style: 'brand' },
              { text: labels.subtitle, style: 'subtitle', margin: [0, 2, 0, 6] },
              { text: `${labels.generatedAt}: ${formatDateLabel(report.createdAt)}  |  ${labels.targetMarket}: ${report.targetMarket}`, style: 'subtitle' },
            ],
          },
          {
            width: 'auto',
            alignment: 'right',
            stack: [
              { text: labels.overallScore, style: 'subtitle' },
              { text: `${report.overallScore} / 100`, fontSize: 22, bold: true, color: scoreColor(report.overallScore) },
            ],
          },
        ],
      },
      { text: labels.categoriesTitle, style: 'sectionTitle' },
      { table: { widths: ['*', 140], body: buildCategoryRows(report, labels) }, layout: 'lightHorizontalLines' },
      { text: labels.verdictTitle, style: 'sectionTitle' },
      { text: report.summary },
      { text: labels.criticalIssuesTitle, style: 'sectionTitle' },
      report.criticalIssues.length > 0 ? { ul: [...report.criticalIssues] } : { text: labels.emptyList, style: 'muted' },
      { text: labels.missingKeywordsTitle, style: 'sectionTitle' },
      ...keywordsSection,
      { text: labels.bulletRewritesTitle, style: 'sectionTitle' },
      ...buildRewriteBlocks(report.bulletRewrites, labels),
      { text: labels.actionPlanTitle, style: 'sectionTitle' },
      report.actionPlan.length > 0 ? { ol: [...report.actionPlan] } : { text: labels.emptyList, style: 'muted' },
    ],
  };
}

async function generateReportPdfBuffer(deps: PdfReportServiceDeps, report: FullAnalysisReport): Promise<Buffer> {
  const renderDoc = deps.renderDoc ?? renderPdfBuffer;
  const translations = deps.translations ?? getDefaultTranslationService();
  const labels = await translations.getPdfLabels(report.language);
  const docDefinition = buildReportDocDefinition(report, labels);
  return renderDoc(docDefinition);
}

/** Returns the localized PDF download attachment filename for the given report language. */
export function getReportPdfFilename(language: ReportLanguage): string {
  return language === ReportLanguage.PL ? 'RentgenCV-Raport.pdf' : 'RentgenCV-Report.pdf';
}

/** Creates the stateless `PdfReportService` rendering full ATS reports in RAM via `pdfmake` + Roboto. */
export function createPdfReportService(deps: PdfReportServiceDeps = {}): PdfReportService {
  return {
    generatePdf: (report: FullAnalysisReport): Promise<Buffer> => generateReportPdfBuffer(deps, report),
  };
}

/** Lazily constructs and shares the default `PdfReportService` instance. */
export function getDefaultPdfReportService(): PdfReportService {
  if (!cachedDefaultPdfReportService) {
    cachedDefaultPdfReportService = createPdfReportService();
  }

  return cachedDefaultPdfReportService;
}
