import { useTranslate } from '@tolgee/react';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Turnstile } from '../../core/env';
import type { TLocale } from '../../helpers/constants';
import styles from './turnstile-widget.module.scss';

const TURNSTILE_SCRIPT_ID = 'cloudflare-turnstile-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileRenderOptions {
  sitekey: string;
  language?: string;
  theme?: 'light' | 'dark' | 'auto';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

interface WindowWithTurnstile extends Window {
  turnstile?: TurnstileApi;
}

export interface TurnstileWidgetProps {
  onTokenChange: (token: string | null) => void;
  resetKey: number;
  language: TLocale;
  siteKey?: string;
}

function getTurnstileApi(): TurnstileApi | undefined {
  return (window as WindowWithTurnstile).turnstile;
}

function ensureTurnstileScript(onReady: () => void, onError: () => void): () => void {
  if (getTurnstileApi()) {
    onReady();
    return (): void => {};
  }

  let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  script.addEventListener('load', onReady);
  script.addEventListener('error', onError);

  return (): void => {
    script?.removeEventListener('load', onReady);
    script?.removeEventListener('error', onError);
  };
}

export default function TurnstileWidget({ onTokenChange, resetKey, language, siteKey }: TurnstileWidgetProps): ReactElement {
  const { t } = useTranslate();
  const resolvedSiteKey = siteKey ?? Turnstile.SITE_KEY;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef<(token: string | null) => void>(onTokenChange);
  onTokenChangeRef.current = onTokenChange;

  const [hasLoadError, setHasLoadError] = useState<boolean>(false);

  useEffect(() => {
    if (!resolvedSiteKey) {
      return undefined;
    }

    let isDisposed = false;

    const mountWidget = (): void => {
      if (isDisposed || !containerRef.current) {
        return;
      }
      const api = getTurnstileApi();
      if (!api) {
        return;
      }
      setHasLoadError(false);
      widgetIdRef.current = api.render(containerRef.current, {
        sitekey: resolvedSiteKey,
        language,
        theme: 'light',
        callback: (token: string): void => onTokenChangeRef.current(token),
        'expired-callback': (): void => onTokenChangeRef.current(null),
        'error-callback': (): void => onTokenChangeRef.current(null),
      });
    };

    const handleScriptError = (): void => {
      if (!isDisposed) {
        setHasLoadError(true);
        onTokenChangeRef.current(null);
      }
    };

    const detachScript = ensureTurnstileScript(mountWidget, handleScriptError);

    return (): void => {
      isDisposed = true;
      detachScript();
      const api = getTurnstileApi();
      if (api && widgetIdRef.current) {
        api.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [resolvedSiteKey, language]);

  useEffect(() => {
    if (resetKey === 0) {
      return;
    }
    const api = getTurnstileApi();
    if (api && widgetIdRef.current) {
      api.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!resolvedSiteKey) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.warning}>
          {t('home.form.turnstileMissingKey', 'Brak skonfigurowanego klucza Cloudflare Turnstile (VITE_TURNSTILE_SITE_KEY).')}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div ref={containerRef} />
      {hasLoadError && (
        <p className={styles.warning} role="alert">
          {t('home.form.turnstileLoadError', 'Nie udało się załadować weryfikacji Cloudflare Turnstile. Odśwież stronę.')}
        </p>
      )}
    </div>
  );
}
