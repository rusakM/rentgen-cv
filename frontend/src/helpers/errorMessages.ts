import { ErrorCode } from '@shared/enums';

export type TranslateFn = (key: string, defaultValue?: string, params?: Record<string, string | number>) => string;

const DEFAULT_ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.UNPARSABLE_PDF]:
    'Parser ATS wyciągnął tylko {extractedChars} znaków. Plik PDF mógł zostać wyeksportowany jako obrazek lub z błędnym kodowaniem czcionek.',
  [ErrorCode.CORRUPTED_OR_ENCRYPTED_PDF]: 'Plik PDF jest uszkodzony lub zabezpieczony hasłem — systemy ATS go odrzucą.',
  [ErrorCode.CV_TOO_LONG]:
    'Wykryto {extractedChars} znaków, co przekracza limit {maxChars} znaków. Skróć CV do zwięzłego formatu 1–3 stron.',
  [ErrorCode.AI_PROVIDER_TIMEOUT]: 'Przekroczono limit 25 s odpowiedzi modelu AI. Twój plik nie został zapisany.',
  [ErrorCode.AI_ANALYSIS_FAILED]: 'Wystąpił chwilowy błąd silnika analizy AI. Spróbuj ponownie za chwilę.',
  [ErrorCode.VALIDATION_ERROR]: 'Nieprawidłowe dane formularza. Sprawdź wprowadzone pola i spróbuj ponownie.',
  [ErrorCode.INVALID_FILE_FORMAT]: 'Nieobsługiwany format pliku. Wgraj poprawny dokument .pdf.',
  [ErrorCode.FILE_TOO_LARGE]: 'Plik PDF przekracza maksymalny dopuszczalny rozmiar 5 MB.',
  [ErrorCode.TURNSTILE_FAILED]: 'Weryfikacja anty-bot nie powiodła się. Potwierdź ponownie Cloudflare Turnstile.',
  [ErrorCode.RATE_LIMIT_EXCEEDED]: 'Wykorzystano limit 3 darmowych skanów CV w ciągu 24 godzin. Spróbuj ponownie później.',
  [ErrorCode.REPORT_NOT_FOUND]: 'Nie znaleziono sesji raportu po stronie serwera.',
  [ErrorCode.ALREADY_PAID]: 'Ten raport został już opłacony.',
  [ErrorCode.REPORT_NOT_PAID]: 'Płatność nie została jeszcze potwierdzona. Poczekaj chwilę.',
  [ErrorCode.INVALID_ENCRYPTED_PAYLOAD]: 'Lokalny zaszyfrowany token raportu jest nieprawidłowy lub uszkodzony.',
  [ErrorCode.DECRYPTION_FAILED]: 'Nie udało się odszyfrować raportu dla podanego identyfikatora.',
  [ErrorCode.PDF_EXPORT_LIMIT_REACHED]: 'Osiągnięto limit 10 pobrań pliku PDF dla tego raportu.',
  [ErrorCode.EMAIL_ALREADY_SENT]: 'Raport PDF został już raz wysłany na podany adres e-mail.',
  [ErrorCode.EMAIL_DELIVERY_FAILED]: 'Nie udało się wysłać wiadomości e-mail przez SMTP. Sprawdź adres i spróbuj ponownie.',
  [ErrorCode.STRIPE_ERROR]: 'Błąd bramki płatności podczas uruchamiania Stripe Checkout. Spróbuj ponownie.',
  [ErrorCode.INVALID_WEBHOOK_SIGNATURE]: 'Nieprawidłowy podpis webhooka Stripe.',
  [ErrorCode.INTERNAL_ERROR]: 'Wystąpił nieoczekiwany błąd serwera. Spróbuj ponownie za chwilę.',
};

function extractTemplateParams(meta?: Record<string, unknown>): Record<string, string | number> | undefined {
  if (!meta) {
    return undefined;
  }
  const params: Record<string, string | number> = {};
  let hasParams = false;
  for (const [key, value] of Object.entries(meta)) {
    if (typeof value === 'string' || typeof value === 'number') {
      params[key] = value;
      hasParams = true;
    }
  }
  return hasParams ? params : undefined;
}

export function getTranslatedErrorMessage(t: TranslateFn, code: ErrorCode, meta?: Record<string, unknown>): string {
  const defaultValue = DEFAULT_ERROR_MESSAGES[code] ?? DEFAULT_ERROR_MESSAGES[ErrorCode.INTERNAL_ERROR];
  const params = extractTemplateParams(meta);
  return t(`errors.${code}`, defaultValue, params);
}
