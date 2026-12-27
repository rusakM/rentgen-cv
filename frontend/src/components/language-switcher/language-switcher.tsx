import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import { LocalesEnum, type TLocale } from '../../helpers/constants';
import { useCurrentLanguage } from '../../hooks/useCurrentLanguage';
import tolgeeConfig from '../../translations';
import { setCurrentLocale } from '../../translations/utils';
import styles from './language-switcher.module.scss';

function applyLocaleSelection(locale: TLocale): void {
  setCurrentLocale(locale);
  void tolgeeConfig.changeLanguage(locale);
}

function selectPolishLocale(): void {
  applyLocaleSelection(LocalesEnum.pl);
}

function selectEnglishLocale(): void {
  applyLocaleSelection(LocalesEnum.en);
}

function buildOptionClassName(isActive: boolean): string {
  return [styles.option, isActive ? styles.active : ''].filter(Boolean).join(' ');
}

export default function LanguageSwitcher(): ReactElement {
  const { t } = useTranslate();
  const activeLocale = useCurrentLanguage();
  const isPolish = activeLocale === LocalesEnum.pl;
  const isEnglish = activeLocale === LocalesEnum.en;

  return (
    <div className={styles.switcher} role="group" aria-label={t('app.language.switcherLabel', 'Przełącznik języka')}>
      <button type="button" className={buildOptionClassName(isPolish)} aria-pressed={isPolish} onClick={selectPolishLocale}>
        PL
      </button>
      <button type="button" className={buildOptionClassName(isEnglish)} aria-pressed={isEnglish} onClick={selectEnglishLocale}>
        EN
      </button>
    </div>
  );
}
