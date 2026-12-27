import { ReportLanguage } from '@shared/enums';
import { LocalesEnum, type TLocale } from './constants';

export type ScoreTone = 'critical' | 'warning' | 'good';

const CRITICAL_SCORE_MAX = 49;
const WARNING_SCORE_MAX = 74;
const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;
const SHORT_ID_LENGTH = 8;

export function getScoreTone(score: number): ScoreTone {
  if (score <= CRITICAL_SCORE_MAX) {
    return 'critical';
  }
  if (score <= WARNING_SCORE_MAX) {
    return 'warning';
  }
  return 'good';
}

export function mapUiLanguageToReportLanguage(language: string | undefined): ReportLanguage {
  if (typeof language === 'string' && language.trim().toLowerCase().startsWith(LocalesEnum.en)) {
    return ReportLanguage.EN;
  }
  return ReportLanguage.PL;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes >= BYTES_PER_MB) {
    return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
  }
  if (bytes >= BYTES_PER_KB) {
    return `${Math.round(bytes / BYTES_PER_KB)} KB`;
  }
  return `${Math.round(bytes)} B`;
}

export function shortenReportId(reportId: string): string {
  return reportId.slice(0, SHORT_ID_LENGTH);
}

export function formatReportDate(isoDate: string, locale: TLocale = LocalesEnum.pl): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const intlLocale = locale === LocalesEnum.en ? 'en-US' : 'pl-PL';
  return new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
