import * as TolgeeReact from '@tolgee/react';
import { useEffect, useState } from 'react';
import type { TLocale } from '../helpers/constants';
import { getCurrentLocale, isSupportedLocale, LOCALE_STORAGE_KEY } from '../translations/utils';

interface TolgeeInstanceLike {
  getLanguage: () => string | undefined;
}

interface TolgeeModuleLike {
  useTolgee?: (events?: Array<'language'>) => TolgeeInstanceLike;
}

function createLocaleStorageListener(onLocaleChange: (locale: TLocale) => void): (event: StorageEvent) => void {
  return (event: StorageEvent): void => {
    if (event.key === LOCALE_STORAGE_KEY) {
      onLocaleChange(getCurrentLocale());
    }
  };
}

export function useCurrentLanguage(): TLocale {
  const [fallbackLocale, setFallbackLocale] = useState<TLocale>(getCurrentLocale);

  useEffect(() => {
    const handleStorage = createLocaleStorageListener(setFallbackLocale);
    window.addEventListener('storage', handleStorage);
    return (): void => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  try {
    const readTolgee = (TolgeeReact as TolgeeModuleLike).useTolgee;
    if (typeof readTolgee === 'function') {
      const tolgee = readTolgee(['language']);
      const activeLanguage = tolgee?.getLanguage();
      if (isSupportedLocale(activeLanguage)) {
        return activeLanguage;
      }
    }
  } catch {
    // TolgeeProvider or useTolgee mock may be absent in isolated unit tests
  }

  return fallbackLocale;
}
