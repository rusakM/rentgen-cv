import type { AnalysisReportPreview, FullAnalysisReport, LocalStoredReport } from '@shared/types';
import { useCallback, useEffect, useRef, useState } from 'react';

export const LOCAL_REPORTS_STORAGE_KEY = 'ats_analyzer_reports_v1';
export const MAX_LOCAL_REPORTS = 5;

export interface LocalReportsState {
  reports: LocalStoredReport[];
  saveReportPreview: (preview: AnalysisReportPreview, encryptedPayload: string) => void;
  markReportUnlocked: (reportId: string, fullReport: FullAnalysisReport) => void;
  markEmailSent: (reportId: string) => void;
  getReportById: (reportId: string) => LocalStoredReport | undefined;
  clearAllHistory: () => void;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidStoredReport(value: unknown): value is LocalStoredReport {
  if (!isPlainRecord(value)) {
    return false;
  }
  const { reportId, encryptedPayload, preview } = value;
  if (typeof reportId !== 'string' || typeof encryptedPayload !== 'string' || !isPlainRecord(preview)) {
    return false;
  }
  return typeof preview.reportId === 'string' && typeof preview.createdAt === 'string';
}

function parseTimestamp(isoDate: string): number {
  const parsed = Date.parse(isoDate);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareReportsNewestFirst(a: LocalStoredReport, b: LocalStoredReport): number {
  return parseTimestamp(b.preview.createdAt) - parseTimestamp(a.preview.createdAt);
}

export function readStoredReports(): LocalStoredReport[] {
  try {
    const raw = localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidStoredReport).sort(compareReportsNewestFirst).slice(0, MAX_LOCAL_REPORTS);
  } catch {
    return [];
  }
}

export function writeStoredReports(reports: LocalStoredReport[]): void {
  try {
    localStorage.setItem(LOCAL_REPORTS_STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function upsertReportPreview(existing: LocalStoredReport[], preview: AnalysisReportPreview, encryptedPayload: string): LocalStoredReport[] {
  const previous = existing.find((item) => item.reportId === preview.reportId);
  const withoutCurrent = existing.filter((item) => item.reportId !== preview.reportId);
  const nextRecord: LocalStoredReport = {
    reportId: preview.reportId,
    preview,
    encryptedPayload,
    fullReport: previous?.fullReport,
    emailSent: previous?.emailSent,
  };
  return [nextRecord, ...withoutCurrent].sort(compareReportsNewestFirst).slice(0, MAX_LOCAL_REPORTS);
}

export function applyUnlockedReport(existing: LocalStoredReport[], reportId: string, fullReport: FullAnalysisReport): LocalStoredReport[] {
  return existing.map((item) => (item.reportId === reportId ? { ...item, fullReport } : item));
}

export function applyEmailSentFlag(existing: LocalStoredReport[], reportId: string): LocalStoredReport[] {
  return existing.map((item) => (item.reportId === reportId ? { ...item, emailSent: true } : item));
}

function createStorageSyncListener(onSync: () => void): (event: StorageEvent) => void {
  return (event: StorageEvent): void => {
    if (event.key === LOCAL_REPORTS_STORAGE_KEY || event.key === null) {
      onSync();
    }
  };
}

export function useLocalReports(): LocalReportsState {
  const [reports, setReports] = useState<LocalStoredReport[]>(readStoredReports);
  const reportsRef = useRef<LocalStoredReport[]>(reports);
  reportsRef.current = reports;

  const commitReports = useCallback((nextReports: LocalStoredReport[]): void => {
    reportsRef.current = nextReports;
    writeStoredReports(nextReports);
    setReports(nextReports);
  }, []);

  const syncFromStorage = useCallback((): void => {
    const freshReports = readStoredReports();
    reportsRef.current = freshReports;
    setReports(freshReports);
  }, []);

  useEffect(() => {
    const handleStorage = createStorageSyncListener(syncFromStorage);
    window.addEventListener('storage', handleStorage);
    return (): void => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncFromStorage]);

  const saveReportPreview = useCallback(
    (preview: AnalysisReportPreview, encryptedPayload: string): void => {
      const nextReports = upsertReportPreview(reportsRef.current, preview, encryptedPayload);
      commitReports(nextReports);
    },
    [commitReports],
  );

  const markReportUnlocked = useCallback(
    (reportId: string, fullReport: FullAnalysisReport): void => {
      const nextReports = applyUnlockedReport(reportsRef.current, reportId, fullReport);
      commitReports(nextReports);
    },
    [commitReports],
  );

  const markEmailSent = useCallback(
    (reportId: string): void => {
      const nextReports = applyEmailSentFlag(reportsRef.current, reportId);
      commitReports(nextReports);
    },
    [commitReports],
  );

  const getReportById = useCallback((reportId: string): LocalStoredReport | undefined => {
    return reportsRef.current.find((item) => item.reportId === reportId);
  }, []);

  const clearAllHistory = useCallback((): void => {
    try {
      localStorage.removeItem(LOCAL_REPORTS_STORAGE_KEY);
    } catch {
      // Ignore storage access restrictions
    }
    reportsRef.current = [];
    setReports([]);
  }, []);

  return {
    reports,
    saveReportPreview,
    markReportUnlocked,
    markEmailSent,
    getReportById,
    clearAllHistory,
  };
}
