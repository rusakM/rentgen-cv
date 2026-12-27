import { FormatIcu } from '@tolgee/format-icu';
import { BackendFetch, DevTools, FormatSimple, Tolgee, type TolgeeInstance } from '@tolgee/react';
import { TolgeeEnv } from '../core/env';
import { DEFAULT_LOCALE, getCurrentLocale } from './utils';

function createTolgeeConfig(): TolgeeInstance {
  const builder = Tolgee().use(BackendFetch({ prefix: '/cdn/translations' })).use(FormatSimple()).use(FormatIcu());

  if (import.meta.env.DEV) {
    return builder.use(DevTools()).init({
      language: getCurrentLocale(),
      defaultLanguage: DEFAULT_LOCALE,
      fallbackLanguage: DEFAULT_LOCALE,
      apiUrl: TolgeeEnv.API_URL || undefined,
      apiKey: import.meta.env.VITE_TOLGEE_API_KEY || undefined,
    });
  }

  return builder.init({
    language: getCurrentLocale(),
    defaultLanguage: DEFAULT_LOCALE,
    fallbackLanguage: DEFAULT_LOCALE,
  });
}

const tolgeeConfig: TolgeeInstance = createTolgeeConfig();

export default tolgeeConfig;
