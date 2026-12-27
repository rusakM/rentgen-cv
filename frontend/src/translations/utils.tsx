import { Fragment, type ReactElement } from 'react';
import { LocalesEnum, SUPPORTED_LOCALES, type TLocale } from '../helpers/constants';

export const LOCALE_STORAGE_KEY = 'locale';
export const DEFAULT_LOCALE: TLocale = LocalesEnum.pl;

export function isSupportedLocale(value: string | null | undefined): value is TLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function getCurrentLocale(): TLocale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(stored)) {
      return stored;
    }
  } catch {
    // localStorage may be unavailable in restricted browser contexts
  }
  return DEFAULT_LOCALE;
}

export function setCurrentLocale(locale: TLocale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

function renderLineWithBreak(line: string, index: number, lines: string[]): ReactElement {
  const isLastLine = index === lines.length - 1;
  return (
    <Fragment key={index}>
      {line}
      {!isLastLine && <br />}
    </Fragment>
  );
}

export function formatNewLines(text: string): ReactElement {
  return <>{text.split('<br>').map(renderLineWithBreak)}</>;
}
