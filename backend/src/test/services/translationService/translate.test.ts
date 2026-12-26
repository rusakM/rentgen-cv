import { ReportLanguage } from '@shared/enums';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createTranslationService } from '../../../services/translationService.js';

const tempDirs: string[] = [];

async function createTempCacheDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rentgencv-i18n-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('TranslationService', () => {
  it('returns built-in PL and EN PDF defaults when Tolgee cache directory does not exist', async () => {
    const service = createTranslationService({ cacheDir: path.join(os.tmpdir(), 'non-existent-rentgencv-translations') });

    const plLabels = await service.getPdfLabels(ReportLanguage.PL);
    const enLabels = await service.getPdfLabels(ReportLanguage.EN);

    expect(plLabels.missingKeywordsTitle).toBe('Brakujące słowa kluczowe');
    expect(plLabels.actionPlanTitle).toBe('Plan działania krok po kroku');
    expect(enLabels.missingKeywordsTitle).toBe('Missing Keywords');
    expect(enLabels.actionPlanTitle).toBe('Step-by-Step Action Plan');
  });

  it('loads and merges flat and nested Tolgee JSON files from cacheDir', async () => {
    const cacheDir = await createTempCacheDir();
    await writeFile(path.join(cacheDir, 'pl.json'), JSON.stringify({ pdf: { missingKeywordsTitle: 'Brakujące kompetencje z Tolgee' }, 'pdf.actionPlanTitle': 'Twoje kolejne kroki' }), 'utf8');
    await writeFile(path.join(cacheDir, 'en.json'), JSON.stringify({ pdf: { verdictTitle: 'Tolgee Recruiter Summary' } }), 'utf8');

    const service = createTranslationService({ cacheDir });
    const plLabels = await service.getPdfLabels(ReportLanguage.PL);
    const enLabels = await service.getPdfLabels(ReportLanguage.EN);

    expect(plLabels.missingKeywordsTitle).toBe('Brakujące kompetencje z Tolgee');
    expect(plLabels.actionPlanTitle).toBe('Twoje kolejne kroki');
    expect(plLabels.verdictTitle).toBe('Werdykt rekrutera');
    expect(enLabels.verdictTitle).toBe('Tolgee Recruiter Summary');
    expect(enLabels.missingKeywordsTitle).toBe('Missing Keywords');
  });

  it('loads and merges email.* templates from Tolgee JSON files and provides PL/EN defaults', async () => {
    const cacheDir = await createTempCacheDir();
    await writeFile(path.join(cacheDir, 'pl.json'), JSON.stringify({ email: { subject: 'Tolgee: Twój Raport ATS' } }), 'utf8');

    const service = createTranslationService({ cacheDir });
    const plEmail = await service.getEmailTemplates(ReportLanguage.PL);
    const enEmail = await service.getEmailTemplates(ReportLanguage.EN);

    expect(plEmail.subject).toBe('Tolgee: Twój Raport ATS');
    expect(plEmail.scoreLine).toContain('{score}');
    expect(enEmail.subject).toBe('Your Full RentgenCV ATS Report (PDF)');
  });

  it('supports namespaced Tolgee folder exports (e.g. pl/pdf.json and pl/email.json)', async () => {
    const cacheDir = await createTempCacheDir();
    await mkdir(path.join(cacheDir, 'pl'), { recursive: true });
    await writeFile(path.join(cacheDir, 'pl', 'pdf.json'), JSON.stringify({ verdictTitle: 'Werdykt z namespace' }), 'utf8');
    await writeFile(path.join(cacheDir, 'pl', 'email.json'), JSON.stringify({ subject: 'Temat z namespace' }), 'utf8');

    const service = createTranslationService({ cacheDir });
    const plLabels = await service.getPdfLabels(ReportLanguage.PL);
    const plEmail = await service.getEmailTemplates(ReportLanguage.PL);

    expect(plLabels.verdictTitle).toBe('Werdykt z namespace');
    expect(plEmail.subject).toBe('Temat z namespace');
  });

  it('falls back gracefully to defaults when a cached JSON file is invalid', async () => {
    const cacheDir = await createTempCacheDir();
    await writeFile(path.join(cacheDir, 'pl.json'), '{broken-json', 'utf8');

    const service = createTranslationService({ cacheDir });
    const labels = await service.getPdfLabels(ReportLanguage.PL);
    expect(labels.categoriesTitle).toBe('Oceny cząstkowe');
  });
});
