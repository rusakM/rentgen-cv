import { ReportLanguage, TargetMarket } from '@shared/enums';
import type { AnalysisReportPreview, FullAnalysisReport } from '@shared/types';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOCAL_REPORTS_STORAGE_KEY, useLocalReports } from '../../../hooks/useLocalReports';

const SAMPLE_PREVIEW: AnalysisReportPreview = {
  reportId: 'rep-unlock-1',
  createdAt: '2026-12-10T12:00:00.000Z',
  targetMarket: TargetMarket.US_UK_GLOBAL,
  language: ReportLanguage.EN,
  atsParsable: true,
  hasJobDescription: true,
  overallScore: 68,
  summary: 'Solid structure, weak metrics.',
  criticalIssues: ['No KPI numbers in recent role'],
  totalCriticalIssuesCount: 4,
  totalBulletRewritesCount: 3,
  totalMissingKeywordsCount: 5,
};

const SAMPLE_FULL_REPORT: FullAnalysisReport = {
  reportId: 'rep-unlock-1',
  createdAt: '2026-12-10T12:00:00.000Z',
  targetMarket: TargetMarket.US_UK_GLOBAL,
  language: ReportLanguage.EN,
  atsParsable: true,
  hasJobDescription: true,
  overallScore: 68,
  categories: {
    atsReadability: 92,
    impactAndMetrics: 54,
    keywordsMatch: 60,
    structureAndFormatting: 78,
  },
  summary: 'Solid structure, weak metrics.',
  criticalIssues: ['No KPI numbers in recent role'],
  missingKeywords: ['Kubernetes', 'Terraform'],
  bulletRewrites: [
    {
      original: 'Worked on API performance',
      improved: 'Reduced p95 API latency by 42% through Redis caching',
      reason: 'Adds measurable impact using XYZ formula',
    },
  ],
  actionPlan: ['Add quantified metrics to top 3 roles'],
};

beforeEach(() => {
  localStorage.clear();
});

describe('useLocalReports.markReportUnlocked and markEmailSent', () => {
  it('stores decrypted fullReport and emailSent flag in state and localStorage', () => {
    const { result } = renderHook(() => useLocalReports());

    act(() => {
      result.current.saveReportPreview(SAMPLE_PREVIEW, 'iv.tag.cipher');
    });

    act(() => {
      result.current.markReportUnlocked('rep-unlock-1', SAMPLE_FULL_REPORT);
      result.current.markEmailSent('rep-unlock-1');
    });

    const updated = result.current.getReportById('rep-unlock-1');
    expect(updated?.fullReport).toEqual(SAMPLE_FULL_REPORT);
    expect(updated?.emailSent).toBe(true);

    const persisted = JSON.parse(localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY) as string) as Array<{
      reportId: string;
      fullReport?: FullAnalysisReport;
      emailSent?: boolean;
    }>;
    expect(persisted[0]?.fullReport?.overallScore).toBe(68);
    expect(persisted[0]?.emailSent).toBe(true);
  });
});
