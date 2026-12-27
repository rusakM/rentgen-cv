import { beforeEach, describe, expect, it } from 'vitest';
import { getCurrentLocale, LOCALE_STORAGE_KEY, setCurrentLocale } from '../../../translations/utils';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'pl';
});

describe('translations locale utils', () => {
  it('defaults to Polish when no locale is persisted or value is unsupported', () => {
    expect(getCurrentLocale()).toBe('pl');

    localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');
    expect(getCurrentLocale()).toBe('pl');
  });

  it('persists selected locale under localStorage key locale and updates document lang', () => {
    setCurrentLocale('en');

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(getCurrentLocale()).toBe('en');
  });
});
