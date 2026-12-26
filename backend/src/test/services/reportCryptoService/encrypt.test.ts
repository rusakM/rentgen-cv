import { ReportLanguage, TargetMarket } from '@shared/enums';
import type { FullAnalysisReport } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { createReportCryptoService } from '../../../services/reportCryptoService.js';

const TEST_KEY = '0123456789abcdef'.repeat(4);

const sampleReport: FullAnalysisReport = {
  reportId: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-12-24T20:00:00.000Z',
  targetMarket: TargetMarket.PL_EU,
  language: ReportLanguage.PL,
  atsParsable: true,
  hasJobDescription: true,
  overallScore: 74,
  categories: { atsReadability: 85, impactAndMetrics: 62, keywordsMatch: 70, structureAndFormatting: 79 },
  summary: 'Solidne doświadczenie, ale zbyt mało twardych metryk.',
  criticalIssues: ['Brak liczb przy projektach', 'Brak klauzuli RODO', 'Zbyt długie akapity'],
  missingKeywords: ['Docker', 'TypeScript'],
  bulletRewrites: [
    {
      original: 'Tworzyłem aplikacje webowe w React.',
      improved: 'Zbudowałem 3 aplikacje w React, skracając czas ładowania o [X%].',
      reason: 'Dodaje konkretny zakres i mierzalny efekt metodą XYZ.',
    },
  ],
  actionPlan: ['Dodaj metryki do doświadczenia', 'Dodaj klauzulę RODO'],
};

describe('ReportCryptoService.encrypt', () => {
  it('returns <iv>.<authTag>.<ciphertext> formatted base64url token and uses unique IV per call', () => {
    const service = createReportCryptoService(TEST_KEY);

    const tokenA = service.encrypt(sampleReport.reportId, sampleReport);
    const tokenB = service.encrypt(sampleReport.reportId, sampleReport);

    const partsA = tokenA.split('.');
    const partsB = tokenB.split('.');

    expect(partsA).toHaveLength(3);
    expect(partsB).toHaveLength(3);
    expect(partsA.every((part) => /^[A-Za-z0-9_-]+$/.test(part))).toBe(true);
    expect(Buffer.from(partsA[0] ?? '', 'base64url')).toHaveLength(12);
    expect(Buffer.from(partsA[1] ?? '', 'base64url')).toHaveLength(16);
    expect(tokenA).not.toBe(tokenB);
  });
});
