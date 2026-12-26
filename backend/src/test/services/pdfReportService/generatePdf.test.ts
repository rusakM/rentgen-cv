import type { FullAnalysisReport } from '@shared/types';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { describe, expect, it, vi } from 'vitest';
import { createPdfParserService } from '../../../services/pdfParserService.js';
import { createPdfReportService } from '../../../services/pdfReportService.js';
import { createTranslationService } from '../../../services/translationService.js';

function createReport(overrides: Partial<FullAnalysisReport> = {}): FullAnalysisReport {
  return {
    reportId: '11111111-1111-4111-8111-111111111111',
    createdAt: '2026-12-26T10:30:00.000Z',
    targetMarket: 'PL_EU',
    language: 'PL',
    atsParsable: true,
    hasJobDescription: true,
    overallScore: 76,
    categories: {
      atsReadability: 88,
      impactAndMetrics: 64,
      keywordsMatch: 72,
      structureAndFormatting: 80,
    },
    summary: 'Zażółć gęślą jaźń — CV czytelne, brakuje twardych metryk w ostatniej roli.',
    criticalIssues: ['Brak klauzuli RODO', 'Brak liczb w opisie efektów'],
    missingKeywords: ['Kubernetes', 'Terraform'],
    bulletRewrites: [
      {
        original: 'Rozwijałem aplikacje backendowe.',
        improved: 'Zbudowałem 5 usług Node.js obsługujących 1200 req/min.',
        reason: 'Dodaje skalę i konkretne technologie.',
      },
    ],
    actionPlan: ['Dodaj metryki XYZ', 'Uzupełnij klauzulę RODO'],
    ...overrides,
  };
}

describe('PdfReportService.generatePdf', () => {
  it('builds docDefinition with Roboto font, Polish labels and diacritics, and passes it to renderer', async () => {
    const renderDoc = vi.fn(async (_doc: TDocumentDefinitions) => Buffer.from('%PDF-1.7\nmock'));

    const service = createPdfReportService({
      renderDoc,
      translations: createTranslationService({ cacheDir: '/tmp/nonexistent-tolgee-cache' }),
    });
    const buffer = await service.generatePdf(createReport());

    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(renderDoc).toHaveBeenCalledTimes(1);

    const capturedDoc = renderDoc.mock.calls[0]?.[0];
    expect(capturedDoc?.defaultStyle?.font).toBe('Roboto');

    const serialized = JSON.stringify(capturedDoc);
    expect(serialized).toContain('Zażółć gęślą jaźń');
    expect(serialized).toContain('Brakujące słowa kluczowe');
    expect(serialized).toContain('Plan działania');
  });

  it('switches headings to English and explains missing job description when hasJobDescription is false', async () => {
    const renderDoc = vi.fn(async (_doc: TDocumentDefinitions) => Buffer.from('%PDF-1.7\nmock-en'));
    const service = createPdfReportService({
      renderDoc,
      translations: createTranslationService({ cacheDir: '/tmp/nonexistent-tolgee-cache' }),
    });

    await service.generatePdf(
      createReport({
        language: 'EN',
        targetMarket: 'US_UK_GLOBAL',
        hasJobDescription: false,
        categories: {
          atsReadability: 92,
          impactAndMetrics: 75,
          keywordsMatch: null,
          structureAndFormatting: 85,
        },
        missingKeywords: [],
      }),
    );

    const capturedDoc = renderDoc.mock.calls[0]?.[0];
    const serialized = JSON.stringify(capturedDoc);
    expect(serialized).toContain('Missing Keywords');
    expect(serialized).toContain('Action Plan');
    expect(serialized).toContain('No job description provided');
  });

  it('renders a valid %PDF- binary preserving Polish characters via embedded Roboto font', async () => {
    const service = createPdfReportService();
    const pdfBuffer = await service.generatePdf(createReport());

    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const parsed = await createPdfParserService().parse(pdfBuffer);
    expect(parsed.text).toContain('Zażółć gęślą jaźń');
    expect(parsed.text).toContain('RentgenCV');
  });
});
