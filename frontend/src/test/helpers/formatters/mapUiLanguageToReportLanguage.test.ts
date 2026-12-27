import { ReportLanguage } from '@shared/enums';
import { describe, expect, it } from 'vitest';
import { mapUiLanguageToReportLanguage } from '../../../helpers/formatters';

describe('mapUiLanguageToReportLanguage', () => {
  it('maps English locales to ReportLanguage.EN', () => {
    expect(mapUiLanguageToReportLanguage('en')).toBe(ReportLanguage.EN);
    expect(mapUiLanguageToReportLanguage('en-US')).toBe(ReportLanguage.EN);
    expect(mapUiLanguageToReportLanguage('EN')).toBe(ReportLanguage.EN);
  });

  it('maps Polish and unknown locales to ReportLanguage.PL', () => {
    expect(mapUiLanguageToReportLanguage('pl')).toBe(ReportLanguage.PL);
    expect(mapUiLanguageToReportLanguage('de')).toBe(ReportLanguage.PL);
    expect(mapUiLanguageToReportLanguage(undefined)).toBe(ReportLanguage.PL);
  });
});
