import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReportLanguage } from '@shared/types';
import type {
  PdfReportLabels,
  TranslationService,
  TranslationServiceOptions,
} from '../models/translations.js';

const DEFAULT_CACHE_DIR = path.resolve(__dirname, '../cache/translations');
const WORKSPACE_CACHE_DIR = path.resolve(process.cwd(), 'src/cache/translations');

const DEFAULT_PDF_LABELS: Record<ReportLanguage, PdfReportLabels> = {
  PL: {
    subtitle: 'RentgenCV — Audyt CV pod systemy ATS i rekruterów (rentgencv.pl)',
    generatedAt: 'Data analizy',
    targetMarket: 'Rynek docelowy',
    overallScore: 'Wynik ogólny',
    categoriesTitle: 'Oceny cząstkowe',
    atsReadability: 'Czytelność ATS',
    impactAndMetrics: 'Wpływ i metryki',
    keywordsMatch: 'Dopasowanie słów kluczowych',
    structureAndFormatting: 'Struktura i formatowanie',
    noJobDescriptionShort: 'Brak ogłoszenia',
    noJobDescriptionNote:
      'Brak treści ogłoszenia w analizie — dopasowanie słów kluczowych zostało pominięte.',
    verdictTitle: 'Werdykt rekrutera',
    criticalIssuesTitle: 'Krytyczne błędy do poprawy',
    missingKeywordsTitle: 'Brakujące słowa kluczowe',
    bulletRewritesTitle: 'Przepisanie kluczowych punktów (Przed -> Po)',
    beforeLabel: 'Przed:',
    afterLabel: 'Po:',
    reasonLabel: 'Uzasadnienie:',
    actionPlanTitle: 'Plan działania krok po kroku',
    emptyList: 'Brak pozycji.',
  },
  EN: {
    subtitle: 'RentgenCV — ATS & Recruiter CV Audit (rentgencv.pl)',
    generatedAt: 'Analysis Date',
    targetMarket: 'Target Market',
    overallScore: 'Overall Score',
    categoriesTitle: 'Category Breakdown',
    atsReadability: 'ATS Readability',
    impactAndMetrics: 'Impact & Metrics',
    keywordsMatch: 'Keywords Match',
    structureAndFormatting: 'Structure & Formatting',
    noJobDescriptionShort: 'N/A (No JD)',
    noJobDescriptionNote:
      'No job description provided — keyword gap analysis was skipped for this audit.',
    verdictTitle: 'Recruiter Verdict',
    criticalIssuesTitle: 'Critical Issues',
    missingKeywordsTitle: 'Missing Keywords',
    bulletRewritesTitle: 'Bullet Rewrites (Before -> After)',
    beforeLabel: 'Before:',
    afterLabel: 'After:',
    reasonLabel: 'Why it works:',
    actionPlanTitle: 'Step-by-Step Action Plan',
    emptyList: 'No items reported.',
  },
};

let cachedDefaultTranslationService: TranslationService | null = null;

function flattenJson(
  node: unknown,
  prefix = '',
  target: Record<string, string> = {},
): Record<string, string> {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) {
    return target;
  }

  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      target[fullKey] = value;
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      flattenJson(value, fullKey, target);
    }
  }

  return target;
}

async function readCachedLanguageFile(
  cacheDir: string,
  language: ReportLanguage,
): Promise<Record<string, string>> {
  const filename = `${language.toLowerCase()}.json`;
  const candidates = [path.join(cacheDir, filename)];
  if (cacheDir === DEFAULT_CACHE_DIR && WORKSPACE_CACHE_DIR !== DEFAULT_CACHE_DIR) {
    candidates.push(path.join(WORKSPACE_CACHE_DIR, filename));
  }

  for (const filePath of candidates) {
    let raw: string;
    try {
      raw = await readFile(filePath, 'utf8');
    } catch {
      continue;
    }

    try {
      return flattenJson(JSON.parse(raw));
    } catch {
      return {};
    }
  }

  return {};
}

/**
 * Creates an async backend translation service loading exported Tolgee JSON files
 * from `backend/src/cache/translations/` and falling back cleanly to defaults.
 */
export function createTranslationService(
  options: TranslationServiceOptions = {},
): TranslationService {
  const cacheDir = options.cacheDir ?? DEFAULT_CACHE_DIR;
  const loadedByLang = new Map<ReportLanguage, Promise<Record<string, string>>>();

  function getCachedEntries(language: ReportLanguage): Promise<Record<string, string>> {
    let entriesPromise = loadedByLang.get(language);
    if (!entriesPromise) {
      entriesPromise = readCachedLanguageFile(cacheDir, language);
      loadedByLang.set(language, entriesPromise);
    }
    return entriesPromise;
  }

  return {
    async get(language: ReportLanguage, key: string, fallback = key): Promise<string> {
      const entries = await getCachedEntries(language);
      const value = entries[key];
      return typeof value === 'string' && value.length > 0 ? value : fallback;
    },

    async getPdfLabels(language: ReportLanguage): Promise<PdfReportLabels> {
      const defaults = DEFAULT_PDF_LABELS[language];
      const entries = await getCachedEntries(language);
      const resolved = { ...defaults };

      for (const field of Object.keys(defaults) as Array<keyof PdfReportLabels>) {
        const override = entries[`pdf.${field}`];
        if (typeof override === 'string' && override.length > 0) {
          resolved[field] = override;
        }
      }

      return resolved;
    },
  };
}

/** Lazily constructs and shares the default backend `TranslationService`. */
export function getDefaultTranslationService(): TranslationService {
  if (!cachedDefaultTranslationService) {
    cachedDefaultTranslationService = createTranslationService();
  }

  return cachedDefaultTranslationService;
}
