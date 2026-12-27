import { ReportLanguage, TargetMarket } from '@shared/enums';
import type { AnalysisReportPreview } from '@shared/types';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOCAL_REPORTS_STORAGE_KEY, useLocalReports } from '../../../hooks/useLocalReports';

const SAMPLE_PREVIEW: AnalysisReportPreview = {
  reportId: 'rep-clear-1',
  createdAt: '2026-12-12T08:00:00.000Z',
  targetMarket: TargetMarket.PL_EU,
  language: ReportLanguage.PL,
  atsParsable: true,
  hasJobDescription: false,
  overallScore: 81,
  summary: 'Strong CV ready to apply.',
  criticalIssues: ['Minor spacing inconsistency'],
  totalCriticalIssuesCount: 1,
  totalBulletRewritesCount: 2,
  totalMissingKeywordsCount: 0,
};

beforeEach(() => {
  localStorage.clear();
});

describe('useLocalReports.clearAllHistory', () => {
  it('clears reports from both React state and localStorage immediately', () => {
    const { result } = renderHook(() => useLocalReports());

    act(() => {
      result.current.saveReportPreview(SAMPLE_PREVIEW, 'enc-payload');
    });
    expect(result.current.reports).toHaveLength(1);

    act(() => {
      result.current.clearAllHistory();
    });

    expect(result.current.reports).toEqual([]);
    expect(localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY)).toBeNull();
  });

  it('synchronizes reports when another browser tab fires a storage event', () => {
    const { result } = renderHook(() => useLocalReports());
    const stored = [{ reportId: SAMPLE_PREVIEW.reportId, preview: SAMPLE_PREVIEW, encryptedPayload: 'enc-tab' }];

    localStorage.setItem(LOCAL_REPORTS_STORAGE_KEY, JSON.stringify(stored));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LOCAL_REPORTS_STORAGE_KEY }));
    });

    expect(result.current.reports).toHaveLength(1);
    expect(result.current.getReportById('rep-clear-1')?.encryptedPayload).toBe('enc-tab');
  });
});
