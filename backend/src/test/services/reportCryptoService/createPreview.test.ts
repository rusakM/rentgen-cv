import { ReportLanguage, TargetMarket } from '@shared/enums';
import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { createPreview } from '../../../services/reportCryptoService.js';

describe('createPreview', () => {
  it('masks paid fields and keeps max 2 criticalIssues, hasJobDescription, and total counts', () => {
    const fullReport: FullAnalysisReport = {
      reportId: '44444444-4444-4444-8444-444444444444',
      createdAt: '2026-12-24T20:10:00.000Z',
      targetMarket: TargetMarket.PL_EU,
      language: ReportLanguage.PL,
      atsParsable: true,
      hasJobDescription: true,
      overallScore: 71,
      categories: { atsReadability: 84, impactAndMetrics: 58, keywordsMatch: 66, structureAndFormatting: 76 },
      summary: 'Czytelna struktura, słaba kwantyfikacja osiągnięć.',
      criticalIssues: ['Błąd 1', 'Błąd 2', 'Błąd 3', 'Błąd 4'],
      missingKeywords: ['Kubernetes', 'PostgreSQL', 'Redis'],
      bulletRewrites: [
        { original: 'O1', improved: 'I1', reason: 'R1' },
        { original: 'O2', improved: 'I2', reason: 'R2' },
        { original: 'O3', improved: 'I3', reason: 'R3' },
      ],
      actionPlan: ['Krok 1', 'Krok 2', 'Krok 3', 'Krok 4'],
    };

    const preview = createPreview(fullReport);

    expect(preview).toEqual({
      reportId: '44444444-4444-4444-8444-444444444444',
      createdAt: '2026-12-24T20:10:00.000Z',
      targetMarket: TargetMarket.PL_EU,
      language: ReportLanguage.PL,
      atsParsable: true,
      hasJobDescription: true,
      overallScore: 71,
      summary: 'Czytelna struktura, słaba kwantyfikacja osiągnięć.',
      criticalIssues: ['Błąd 1', 'Błąd 2'],
      totalCriticalIssuesCount: 4,
      totalBulletRewritesCount: 3,
      totalMissingKeywordsCount: 3,
    });
    expect('categories' in preview).toBe(false);
    expect('missingKeywords' in preview).toBe(false);
    expect('bulletRewrites' in preview).toBe(false);
    expect('actionPlan' in preview).toBe(false);
  });
});
