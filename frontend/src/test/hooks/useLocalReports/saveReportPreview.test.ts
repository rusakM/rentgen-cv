import { ReportLanguage, TargetMarket } from '@shared/enums';
import type { AnalysisReportPreview } from '@shared/types';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOCAL_REPORTS_STORAGE_KEY, useLocalReports } from '../../../hooks/useLocalReports';

function buildPreview(reportId: string, createdAt: string, overallScore = 72): AnalysisReportPreview {
  return {
    reportId,
    createdAt,
    targetMarket: TargetMarket.PL_EU,
    language: ReportLanguage.PL,
    atsParsable: true,
    hasJobDescription: false,
    overallScore,
    summary: `Summary for ${reportId}`,
    criticalIssues: ['Missing quantified metrics'],
    totalCriticalIssuesCount: 3,
    totalBulletRewritesCount: 3,
    totalMissingKeywordsCount: 0,
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe('useLocalReports.saveReportPreview', () => {
  it('persists previews newest-first and evicts the oldest report beyond 5 items (FIFO)', () => {
    const { result } = renderHook(() => useLocalReports());

    act(() => {
      result.current.saveReportPreview(buildPreview('rep-1', '2026-12-01T10:00:00.000Z'), 'enc-1');
      result.current.saveReportPreview(buildPreview('rep-2', '2026-12-02T10:00:00.000Z'), 'enc-2');
      result.current.saveReportPreview(buildPreview('rep-3', '2026-12-03T10:00:00.000Z'), 'enc-3');
      result.current.saveReportPreview(buildPreview('rep-4', '2026-12-04T10:00:00.000Z'), 'enc-4');
      result.current.saveReportPreview(buildPreview('rep-5', '2026-12-05T10:00:00.000Z'), 'enc-5');
      result.current.saveReportPreview(buildPreview('rep-6', '2026-12-06T10:00:00.000Z'), 'enc-6');
    });

    expect(result.current.reports.map((item) => item.reportId)).toEqual(['rep-6', 'rep-5', 'rep-4', 'rep-3', 'rep-2']);
    expect(result.current.getReportById('rep-1')).toBeUndefined();
    expect(result.current.getReportById('rep-6')?.encryptedPayload).toBe('enc-6');

    const persistedRaw = localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY);
    expect(persistedRaw).not.toBeNull();
    const persisted = JSON.parse(persistedRaw as string) as Array<{ reportId: string }>;
    expect(persisted.map((item) => item.reportId)).toEqual(['rep-6', 'rep-5', 'rep-4', 'rep-3', 'rep-2']);
  });

  it('recovers safely with an empty list when localStorage contains corrupted JSON', () => {
    localStorage.setItem(LOCAL_REPORTS_STORAGE_KEY, '{corrupted-json');

    const { result } = renderHook(() => useLocalReports());

    expect(result.current.reports).toEqual([]);
  });
});
