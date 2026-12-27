# SPEC.md — RentgenCV (ATS CV Analyzer MVP)

## 1. Architektura i Stack Technologiczny
**RentgenCV** (`rentgencv.pl`) to bezstanowa aplikacja webowa (Zero-Storage) do audytu CV pod kątem systemów ATS. Serwer pełni rolę procesora w pamięci RAM — nie zapisuje plików PDF, treści CV, wygenerowanych raportów ani adresów e-mail użytkowników.

- **Backend:** Node.js (v20+), TypeScript (`strict: true`, domyślny port **`8081`**), Express.js (`app.set('trust proxy', 1)` dla poprawnego odczytu IP za Nginx/Cloudflare, `helmet`, `cors` z walidacją whitelisty `ALLOWED_ORIGINS`), Socket.io (`src/sockets/` -> `initSockets`), Multer (`memoryStorage`), Joi (walidacja), `pdf-parse` (ekstrakcja tekstu przez bezpieczny import `pdf-parse/lib/pdf-parse.js` + lokalne deklaracje typów), `pdfmake` (generowanie PDF z czcionką Roboto Latin-Ext), `@google/genai` (model `gemini-2.5-flash`), `stripe`, `nodemailer` (transport SMTP — Brevo w produkcji, Mailpit/mock w dev/test). Organizacja endpointów: `src/core/env.ts` (wyłącznie stałe/zmienne), centralny obiekt ścieżek `src/routes.ts` oraz jeden router w `src/controllers/index.ts` rejestrujący kontrolery przez `setupRouting(router)` i nazwane handlery.
- **Bazy danych i Cache:**
  - **PostgreSQL 16:** Przechowuje wyłącznie zanonimizowane rekordy sesji płatności (`payment_sessions` — zero danych osobowych PII).
  - **Redis 7:** Wyłącznie Rate Limiting per IP (brak cache'owania raportów).
- **Frontend:** React (Vite na porcie **`3000`** + TypeScript `strict: true`), **SCSS Modules** (`sass-embedded`, tokeny Penpot w `src/styles/{colors,breakpoints,fonts,mixins,common.module}.scss` z aliasem `@styles/*`, pliki `*.module.scss` w konwencji `kebab-case`, **RWD w podejściu Mobile-First** wsparte przez `react-responsive` — bazowe style pod `360–390px`, breakpointy `$sm: 640px` / `$tablet: 768px` / `$desktop: 1024px` / `$wide: 1280px` zsynchronizowane 1:1 z `src/hooks/useResponsive.ts`, strefy dotyku min. `44px`, zero poziomego przepełnienia), TanStack Query (React Query), Axios (wywołania wyłącznie pod `/api/<endpoint>`, proxy Vite i Nginx ukrywają wewnętrzne `/api/v1`), `socket.io-client`, Cloudflare Turnstile, **Tolgee (`@tolgee/react` + `@tolgee/format-icu`, `src/translations/`, `BackendFetch({ prefix: '/cdn/translations' })`, `PL` domyślny w `localStorage` pod kluczem `locale` + `EN`; aktywny język Tolgee jest jednocześnie parametrem `language` wygenerowanego raportu)**, `localStorage` (persystencja raportów po stronie przeglądarki). Architektura katalogów wzorowana na `senior-vigour`: providery w `src/main.tsx`, minimalistyczny `src/App.tsx` odpowiedzialny wyłącznie za leniwe importy stron (`lazy`) i `<Routes>`, struktura `api/`, `assets/icons/`, `components/`, `context/`, `core/`, `helpers/`, `hooks/`, `page-components/`, `pages/`, `styles/`, `translations/`, `test/`.
- **Struktura projektów:** Dwa niezależne projekty npm — `backend/` (`backend/package.json`) oraz `frontend/` (`frontend/package.json` z **Vite**), bez głównego `package.json` z workspaces. Współdzielone czyste typy z `shared/types/index.ts` są importowane przez alias TypeScript/Vite `@shared/*` (`../shared/*`).
- **Infrastruktura:** Docker Compose z 3 kontenerami (`postgres`, `redis`, `backend` zbindowany na `127.0.0.1:8081`, bez kontenera Nginx w Compose) wdrożony na VPS **Mikrus** z twardymi limitami pamięci (Redis `--maxmemory 64mb --maxmemory-policy allkeys-lru`, Postgres `shared_buffers=128MB`, brak Puppeteera/Chromium). Statyczny build `frontend/dist/`, statyczne tłumaczenia `/cdn/translations/` oraz reverse proxy dla `/api/` (przepisujący na `/api/v1/`) i `/socket.io/` obsługuje istniejący **Nginx na hoście** (szablon `deploy/nginx/rentgencv.conf`). Dozwolone originy CORS dla Express i Socket.io konfigurowane przez `ALLOWED_ORIGINS` (lista rozdzielona `;`).
- **Metodologia:** Spec-Driven Development (SDD) + Test-Driven Development (TDD z **Vitest**, **Supertest** i **Testing Library**).

---

## 2. Architektura Zero-Storage i Kryptografia (Stateless Paywall)
1. **Przetwarzanie wyłącznie w RAM:** Pliki PDF trafiają do bufora `multer.memoryStorage()` dopiero **po** sprawdzeniu limitu IP w Redisie oraz weryfikacji nagłówka `X-Turnstile-Token` w Cloudflare Siteverify API. Limity Multera: max 5 MB, MIME `application/pdf`, dodatkowo weryfikacja magic bytes `%PDF-`. Po zakończeniu przetwarzania referencje do bufora PDF i wyekstrahowanego tekstu są zwalniane.
2. **Szyfrowanie pełnego raportu (`AES-256-GCM`):**
   - Po zakończeniu analizy AI backend szyfruje pełny obiekt `FullAnalysisReport` kluczem `REPORT_ENCRYPTION_KEY` (32 bajty hex z `.env`, walidowane przy starcie aplikacji), losowym 12-bajtowym IV oraz `reportId` ustawionym jako **AAD (Additional Authenticated Data)**.
   - Format tokenu: `<iv_base64url>.<authTag_base64url>.<ciphertext_base64url>`.
   - Zaszyfrowany token trafia do `localStorage` użytkownika razem z jawnym podglądem `AnalysisReportPreview` (tworzonym przez `createPreview`, który zachowuje m.in. `hasJobDescription`, maksymalnie 2 pierwsze elementy `criticalIssues` oraz liczniki ukrytych sekcji).
3. **Odblokowanie i eksport:** Endpointy `/unlock`, `/export-pdf` oraz `/send-email` przyjmują `{ reportId, encryptedPayload }`, weryfikują w PostgreSQL `status === 'PAID'` i odszyfrowują ładunek w RAM z AAD `reportId`. Gwarantuje to brak możliwości ominięcia paywalla ani podmiany treści przed generowaniem PDF/wysyłką e-maila.

---

## 3. Model Danych (PostgreSQL — Bez PII)

Tabela `payment_sessions`:
```sql
CREATE TABLE IF NOT EXISTS payment_sessions (
    report_id UUID PRIMARY KEY,
    status VARCHAR(20) NOT NULL DEFAULT 'UNPAID', -- 'UNPAID' | 'PENDING' | 'PAID'
    stripe_session_id VARCHAR(255) UNIQUE,
    pdf_exported_count INTEGER NOT NULL DEFAULT 0, -- Limit anty-nadużyciowy (max 10 pobrań)
    email_sent BOOLEAN NOT NULL DEFAULT FALSE,     -- Jednorazowa wysyłka e-mail
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    paid_at TIMESTAMP WITH TIME ZONE
);
```

- Wiersz w `payment_sessions` ze statusem `UNPAID` jest tworzony dopiero po udanym wygenerowaniu raportu przez Gemini (tuż przed zaszyfrowaniem i emisją `analysis:completed`), dzięki czemu błędy parsowania PDF lub awarie AI nie zaśmiecają bazy osieroconymi rekordami.
- Retencja: w razie potrzeby starsze nieopłacone sesje (`status IN ('UNPAID', 'PENDING')` starsze niż 30 dni) mogą być bezpiecznie usuwane z bazy bez wpływu na płatne raporty.

---

## 4. Kontrakty API (REST + Socket.io)

Wszystkie błędy HTTP zwracają ustrukturyzowany JSON `ApiErrorResponse`: `{ code: ErrorCode, message: string, meta?: Record<string, unknown> }`.

### 4.1. Zdarzenia i Pokoje Socket.io
- Przed wysłaniem `POST /api/v1/analyze` klient musi mieć aktywne połączenie Socket.io i przekazuje `socket.id` w polu formularza.
- Po nadaniu `reportId` serwer dołącza gniazdo `socketId` do pokoju `report:${reportId}` oraz rozpoczyna przetwarzanie asynchroniczne przez `setImmediate` (po wysłaniu odpowiedzi HTTP `202 Accepted`), co eliminuje race condition między HTTP a pierwszym zdarzeniem Socket.io.
- W razie chwilowego rozłączenia i ponownego połączenia klient emituje `analysis:join` z `{ reportId }`, aby ponownie dołączyć do pokoju `report:${reportId}`.

**Zdarzenia `Client -> Server`:**
- `analysis:join` -> `{ reportId: string }`

**Zdarzenia `Server -> Client` (emitowane do pokoju `report:${reportId}`):**
- `analysis:progress` -> `{ reportId: string, step: 'VALIDATING' | 'EXTRACTING' | 'AI_ANALYZING' | 'FINALIZING', progress: number, message: string }`
- `analysis:completed` -> `{ reportId: string, preview: AnalysisReportPreview, encryptedPayload: string }`
- `analysis:error` -> `{ reportId: string, code: 'UNPARSABLE_PDF' | 'CORRUPTED_OR_ENCRYPTED_PDF' | 'CV_TOO_LONG' | 'AI_PROVIDER_TIMEOUT' | 'AI_ANALYSIS_FAILED', message: string, meta?: Record<string, unknown> }`

### 4.2. Endpointy REST (`/api/v1`)

#### `GET /api/v1/health`
- Sprawdza połączenie z PostgreSQL (`SELECT 1`) i Redisem (`PING`).
- Zwraca `200 OK` `{ status: 'ok', postgres: 'up', redis: 'up' }` lub `503 Service Unavailable` `{ status: 'degraded', postgres: 'up' | 'down', redis: 'up' | 'down' }`.

#### `POST /api/v1/analyze`
- **Nagłówki:**
  - `X-Turnstile-Token`: string (wymagany, walidowany **przed** Multerem)
- **Content-Type:** `multipart/form-data`
- **Pola (walidowane przez Multer + Joi):**
  - `cvFile`: plik PDF (wymagany, max 5 MB, MIME `application/pdf`)
  - `targetMarket`: `'PL_EU' | 'US_UK_GLOBAL'` (wymagany)
  - `language`: `'PL' | 'EN'` (wymagany, równy aktywnemu językowi UI)
  - `jobDescription`: string (opcjonalny, max 10 000 znaków)
  - `socketId`: string (wymagany)
- **Przepływ i kody błędów:**
  1. **Redis Rate Limit Check (przed Multerem):** Sprawdzenie licznika dla `req.ip` (`max 3 udane analizy / 24h`). Jeśli `>= 3` -> `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`).
  2. **Weryfikacja Turnstile (przed Multerem):** Walidacja nagłówka `X-Turnstile-Token` w Cloudflare Siteverify API -> w razie braku lub odrzucenia `403 Forbidden` (`TURNSTILE_FAILED`). Plik PDF nie trafia do RAM.
  3. **Multer (`memoryStorage`) + Magic Bytes + Joi:** Odrzucenie pliku > 5 MB (`400 FILE_TOO_LARGE`), złego MIME lub braku magic bytes `%PDF-` (`400 INVALID_FILE_FORMAT`), bądź błędnych pól formularza (`400 VALIDATION_ERROR`).
  4. **Przyjęcie zadania:** Wygenerowanie `reportId` (UUID v4), podpięcie `socketId` do pokoju `report:${reportId}` i zwrócenie `202 Accepted` `{ reportId }`.
  5. **Asynchroniczne przetwarzanie (`setImmediate`):**
     - Krok `VALIDATING` (10%) -> `EXTRACTING` (30%): ekstrakcja tekstu (`pdf-parse`).
       - Uszkodzony/zaszyfrowany plik -> `analysis:error` (`CORRUPTED_OR_ENCRYPTED_PDF`).
       - Oczyszczony tekst `< 100` znaków lub `< 15` słów -> `analysis:error` (`UNPARSABLE_PDF`, `meta: { extractedChars }`).
       - Oczyszczony tekst `> 25 000` znaków -> `analysis:error` (`CV_TOO_LONG`, `meta: { extractedChars, maxChars: 25000 }`).
       - *W żadnym z powyższych błędów nie naliczamy limitu Redis ani nie wywołujemy Gemini.*
     - **Naliczenie limitu Redis:** Dopiero po udanym odczycie warstwy tekstowej PDF inkrementujemy licznik IP w Redisie (`INCR` + `EXPIRE 86400` dla nowego klucza).
     - Krok `AI_ANALYZING` (55%): wywołanie `@google/genai` (`gemini-2.5-flash`, `temperature: 0.1`, `responseMimeType: "application/json"`, `responseSchema` dla `GeminiAnalysisOutput`, timeout 25 s). W razie przekroczenia czasu -> `analysis:error` (`AI_PROVIDER_TIMEOUT`), w razie innego błędu AI/walidacji JSON -> `analysis:error` (`AI_ANALYSIS_FAILED`).
     - Krok `FINALIZING` (90%): zapis `payment_sessions` (`status = 'UNPAID'`), szyfrowanie `FullAnalysisReport` (`AES-256-GCM` + AAD `reportId`), utworzenie `preview` i emisja `analysis:completed` (100%).

#### `POST /api/v1/payments/checkout`
- **Body (Joi):** `{ reportId: string (UUID v4) }`
- Sprawdza rekord w `payment_sessions`:
  - Brak rekordu -> `404 Not Found` (`REPORT_NOT_FOUND`).
  - `status === 'PAID'` -> `409 Conflict` (`ALREADY_PAID`).
  - `status === 'UNPAID'` lub `status === 'PENDING'` -> tworzy nową sesję Stripe Checkout (`mode: 'payment'`, `currency: 'pln'`, `unit_amount: 1200`, `payment_method_types: ['blik', 'card']`, `metadata: { reportId }`, `client_reference_id: reportId`, `success_url: "${FRONTEND_URL}/report/${reportId}?payment=success"`, `cancel_url: "${FRONTEND_URL}/report/${reportId}?payment=cancelled"`).
- Zapisuje/aktualizuje `stripe_session_id` i ustawia `status = 'PENDING'`.
- Zwraca `200 OK` `{ checkoutUrl: string }`. (Błąd API Stripe -> `502 Bad Gateway` `STRIPE_ERROR`).

#### `POST /api/v1/payments/webhook`
- Wymaga `express.raw({ type: 'application/json' })` zarejestrowanego przed globalnym `express.json()`.
- Weryfikuje podpis `stripe-signature` przez `stripe.webhooks.constructEvent` (błąd -> `400 Bad Request` `INVALID_WEBHOOK_SIGNATURE`).
- Dla `checkout.session.completed` oraz `checkout.session.async_payment_succeeded` (gdy `session.payment_status === 'paid'`) idempotentnie ustawia `status = 'PAID'`, `paid_at = COALESCE(paid_at, NOW())`.
- Zwraca `200 OK` `{ received: true }`.

#### `POST /api/v1/reports/unlock`
- **Body (Joi):** `{ reportId: string (UUID v4), encryptedPayload: string }`
- Weryfikuje rekord w PostgreSQL:
  - Brak rekordu -> `404 Not Found` (`REPORT_NOT_FOUND`).
  - Jeśli `status === 'PENDING'` i istnieje `stripe_session_id`: fallbackowo odpytuje `stripe.checkout.sessions.retrieve(stripe_session_id)`. Jeśli w Stripe `payment_status === 'paid'`, idempotentnie ustawia w bazie `status = 'PAID'`, `paid_at = COALESCE(paid_at, NOW())`.
  - Jeśli status nadal !== `'PAID'` -> `403 Forbidden` (`REPORT_NOT_PAID`).
- Odszyfrowuje `encryptedPayload` z AAD `reportId` (`400 INVALID_ENCRYPTED_PAYLOAD` lub `403 DECRYPTION_FAILED`) i zwraca `200 OK` `{ report: FullAnalysisReport }`.

#### `POST /api/v1/reports/export-pdf`
- **Body (Joi):** `{ reportId: string (UUID v4), encryptedPayload: string }`
- Weryfikuje rekord w PostgreSQL (`404 REPORT_NOT_FOUND`, `403 REPORT_NOT_PAID`), sprawdza limit `pdf_exported_count < 10` (`429 PDF_EXPORT_LIMIT_REACHED`).
- Odszyfrowuje raport w RAM, generuje PDF przez `pdfmake` (czcionka Roboto Latin-Ext, etykiety w języku `report.language`) i inkrementuje `pdf_exported_count`.
- Zwraca `200 OK` bufor `application/pdf` (`Content-Disposition: attachment; filename="RentgenCV-Raport.pdf"` dla `PL` lub `RentgenCV-Report.pdf` dla `EN`).

#### `POST /api/v1/reports/send-email`
- **Body (Joi):** `{ reportId: string (UUID v4), encryptedPayload: string, email: string (email, max 254) }`
- Atomowo blokuje wysyłkę w PostgreSQL (`UPDATE payment_sessions SET email_sent = TRUE WHERE report_id = $1 AND status = 'PAID' AND email_sent = FALSE RETURNING report_id`). Gdy brak zmodyfikowanego wiersza: sprawdza przyczynę i zwraca `404 REPORT_NOT_FOUND`, `403 REPORT_NOT_PAID` lub `409 Conflict` (`EMAIL_ALREADY_SENT`).
- Odszyfrowuje raport, generuje PDF w RAM i wysyła załącznik przez `nodemailer` (Brevo SMTP, zlokalizowany temat i treść w `report.language`).
- Przy błędzie SMTP cofa `email_sent = FALSE` i zwraca `502 Bad Gateway` (`EMAIL_DELIVERY_FAILED`).
- Zwraca `200 OK` `{ sent: true }`. Nigdy nie zapisuje ani nie loguje adresu e-mail.

---

## 5. Współdzielone Typy TypeScript (`shared/types/index.ts`)

```typescript
export type TargetMarket = 'PL_EU' | 'US_UK_GLOBAL';
export type ReportLanguage = 'PL' | 'EN';
export type AnalysisStep = 'VALIDATING' | 'EXTRACTING' | 'AI_ANALYZING' | 'FINALIZING';

export type AnalysisErrorCode =
  | 'UNPARSABLE_PDF'
  | 'CORRUPTED_OR_ENCRYPTED_PDF'
  | 'CV_TOO_LONG'
  | 'AI_PROVIDER_TIMEOUT'
  | 'AI_ANALYSIS_FAILED';

export type HttpErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_FILE_FORMAT'
  | 'FILE_TOO_LARGE'
  | 'TURNSTILE_FAILED'
  | 'RATE_LIMIT_EXCEEDED'
  | 'REPORT_NOT_FOUND'
  | 'ALREADY_PAID'
  | 'REPORT_NOT_PAID'
  | 'INVALID_ENCRYPTED_PAYLOAD'
  | 'DECRYPTION_FAILED'
  | 'PDF_EXPORT_LIMIT_REACHED'
  | 'EMAIL_ALREADY_SENT'
  | 'EMAIL_DELIVERY_FAILED'
  | 'STRIPE_ERROR'
  | 'INVALID_WEBHOOK_SIGNATURE'
  | 'INTERNAL_ERROR';

export type ErrorCode = AnalysisErrorCode | HttpErrorCode;

export interface ApiErrorResponse {
  code: ErrorCode;
  message: string;
  meta?: Record<string, unknown>;
}

export interface BulletRewrite {
  original: string;
  improved: string;
  reason: string;
}

export interface ReportCategories {
  atsReadability: number;         // 0-100
  impactAndMetrics: number;       // 0-100
  keywordsMatch: number | null;   // 0-100 lub null gdy brak ogłoszenia
  structureAndFormatting: number; // 0-100
}

export interface GeminiAnalysisOutput {
  overallScore: number; // 0-100
  categories: ReportCategories;
  summary: string;
  criticalIssues: string[];     // 3-6 elementów
  missingKeywords: string[];    // pusta tablica gdy brak ogłoszenia
  bulletRewrites: BulletRewrite[]; // 3-5 elementów
  actionPlan: string[];         // 4-6 elementów
}

export interface FullAnalysisReport extends GeminiAnalysisOutput {
  reportId: string;
  createdAt: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  atsParsable: boolean;
  hasJobDescription: boolean;
}

export interface AnalysisReportPreview {
  reportId: string;
  createdAt: string;
  targetMarket: TargetMarket;
  language: ReportLanguage;
  atsParsable: boolean;
  hasJobDescription: boolean;
  overallScore: number;
  summary: string;
  criticalIssues: string[]; // Max 2 pierwsze elementy
  totalCriticalIssuesCount: number;
  totalBulletRewritesCount: number;
  totalMissingKeywordsCount: number;
}

export interface AnalysisProgressEvent {
  reportId: string;
  step: AnalysisStep;
  progress: number;
  message: string;
}

export interface AnalysisCompletedEvent {
  reportId: string;
  preview: AnalysisReportPreview;
  encryptedPayload: string;
}

export interface AnalysisErrorEvent {
  reportId: string;
  code: AnalysisErrorCode;
  message: string;
  meta?: Record<string, unknown>;
}

export interface AnalyzeResponse {
  reportId: string;
}

export interface CheckoutRequest {
  reportId: string;
}

export interface CheckoutResponse {
  checkoutUrl: string;
}

export interface UnlockReportRequest {
  reportId: string;
  encryptedPayload: string;
}

export interface UnlockReportResponse {
  report: FullAnalysisReport;
}

export interface ExportPdfRequest {
  reportId: string;
  encryptedPayload: string;
}

export interface SendEmailRequest {
  reportId: string;
  encryptedPayload: string;
  email: string;
}

export interface SendEmailResponse {
  sent: boolean;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  postgres: 'up' | 'down';
  redis: 'up' | 'down';
}
```

---

## 6. Zarządzanie Stanem na Frontendzie (`localStorage`)
- **Klucz:** `ats_analyzer_reports_v1`
- **Struktura:** Tablica max 5 ostatnich rekordów (FIFO według daty `createdAt` — najstarszy usuwany przy przekroczeniu limitu):
  ```typescript
  interface LocalStoredReport {
    reportId: string;
    preview: AnalysisReportPreview;
    encryptedPayload: string;
    fullReport?: FullAnalysisReport;
    emailSent?: boolean;
  }
  ```
- **Powrót ze Stripe (`?payment=success`):**
  - Po wejściu na `/report/:reportId?payment=success` frontend odnajduje `encryptedPayload` w `localStorage`.
  - Jeśli brak wpisu w `localStorage` (np. inna przeglądarka lub tryb incognito) -> wyświetla czytelny komunikat o braku lokalnego zaszyfrowanego raportu w tej przeglądarce (Zero-Storage).
  - Jeśli wpis istnieje -> wywołuje `POST /api/v1/reports/unlock` z mechanizmem **retry/polling** (np. do 5 prób co 1500 ms dla `403 REPORT_NOT_PAID` na wypadek opóźnionego webhooka), zapisuje `fullReport` lokalnie i odblokowuje pełny widok oraz przyciski PDF/E-mail.
- **Anulowanie w Stripe (`?payment=cancelled`):**
  - Wyświetla subtelny banner informujący o anulowanej płatności i pozostawia darmowy podgląd z możliwością ponownego przejścia do płatności.
- **Prywatność:** Przycisk „Usuń całą historię z przeglądarki” czyści `localStorage` natychmiastowo.

- **Tłumaczenia i Tolgee (`@tolgee/react` + `@tolgee/format-icu` + cache backendu):**
  - **Konfiguracja frontendu (`frontend/src/translations/`):** Bez `.tolgeerc.json` i bez lokalnego `src/i18n/{pl,en}.json`. `Tolgee().use(BackendFetch({ prefix: '/cdn/translations' })).use(FormatSimple()).use(FormatIcu())`, a domyślny język `'pl'` jest utrwalany w `localStorage` pod kluczem `'locale'`. Każde wywołanie `t('klucz', 'Domyślny tekst')` przekazuje domyślny tekst jako fallback. Tematyczne pliki `.csv` (`key,en,pl`) gotowe do importu na serwer Tolgee znajdują się w `docs/translations/`.
  - **Tryb deweloperski (`import.meta.env.DEV`):** Wyłącznie wewnątrz `if (import.meta.env.DEV)` dołączane są `DevTools()`, `apiUrl` (`VITE_TOLGEE_API_URL`) oraz `apiKey` (`VITE_TOLGEE_API_KEY`) do edycji in-context na żywo.
  - **Tryb produkcyjny (`frontend/dist/`):** `VITE_TOLGEE_API_KEY` oraz `DevTools()` **nigdy nie trafiają** do publicznego bundle'a JS (usuwane przez dead-code elimination Rollup/Vite). Statyczne pliki JSON tłumaczeń są serwowane z `/cdn/translations/{lang}.json` (Nginx `location /cdn/`).
  - **Backend (`backend/src/cache/translations/`):** Tłumaczenia treści generowanych po stronie backendu (etykiety raportów PDF `pdf.*` oraz szablony e-mail `email.*`) są przechowywane w Tolgee i eksportowane lokalnie / przed buildem do katalogu `backend/src/cache/translations/` (`pl.json`, `en.json`), który jest wykluczony z repozytorium (`.gitignore`); w razie braku plików cache backend bezpiecznie korzysta z wbudowanych wartości domyślnych.
  - **Prywatność i testy:** Na serwer Tolgee trafiają wyłącznie statyczne klucze UI/szablonów (w tym mapowanie `ErrorCode` i `AnalysisStep` z parametrami np. `{ extractedChars }`), nigdy dane CV. W testach Vitest `@tolgee/react` jest mockowane lokalnie (zwracając domyślny tekst lub klucz), a backendowy `TranslationService` działa w pełni offline bez zapytań sieciowych.

---

## 7. Zmienne Środowiskowe (`backend/.env` / `frontend/.env`)
- **Aplikacja i sieć:** `NODE_ENV`, `PORT` (domyślnie `8081`), `FRONTEND_URL` (np. `http://localhost:3000`), `ALLOWED_ORIGINS` (lista originów rozdzielona `;`), `RATE_LIMIT_WHITELIST` (opcjonalna lista IP rozdzielona `;` lub `,` z `.env`, domyślnie pusta `[]`)
- **Bazy danych:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_PORT` (`6380`), `DATABASE_URL`, `REDIS_URL`
- **Kryptografia i API zewnętrzne:** `REPORT_ENCRYPTION_KEY` (64 znaki hex = 32B), `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- **E-mail (Nodemailer + Brevo SMTP):** `SMTP_HOST` (np. `smtp-relay.brevo.com`), `SMTP_PORT` (np. `587`), `SMTP_SECURE` (`false` dla 587 STARTTLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **Frontend (Vite) i Tolgee:** `VITE_API_URL` (domyślnie `'/api'`, bez ujawniania `/api/v1`), `VITE_SOCKET_URL`, `VITE_TURNSTILE_SITE_KEY`, `VITE_TOLGEE_API_URL` (dev), `VITE_TOLGEE_API_KEY` (wyłącznie wewnątrz `if (import.meta.env.DEV)` — nigdy w prod bundle)

---

## 8. Plan Wdrożenia TDD (Kolejność dla Agentów AI)
1. **Etap 1 (Architect):** Inicjalizacja dwóch niezależnych projektów (`backend/package.json` + `backend/tsconfig.json` oraz `frontend/package.json` Vite na porcie `3000` + `frontend/tsconfig.json` + `frontend/vite.config.ts`) z aliasem `@shared/*` wskazującym na `shared/types/` (bez root `package.json` i workspaces), migracja SQL `payment_sessions`, `docker-compose.yml` + `docker-compose.dev.yml` (`postgres`, `redis` na porcie `6380`, `backend` na porcie `8081` z limitami RAM pod Mikrusa), `backend/Dockerfile`, szablon `deploy/nginx/rentgencv.conf` dla Nginxa na hoście (statyczny `frontend/dist/`, WebSockets `/socket.io/`, proxy na `127.0.0.1:8081`, limit `6M`, proxy headers dla `req.ip`).
2. **Etap 2 (Backend TDD):** Moduł `pdf-ats-parsing` (magic bytes, `pdf-parse`, próg 100 znaków / 15 słów, limit 25 000 znaków `CV_TOO_LONG`) + moduł `stateless-crypto-paywall` (AES-256-GCM + AAD, `createPreview` z `hasJobDescription`).
3. **Etap 3 (Backend TDD):** Serwis `gemini-ats-analyzer` (prompt systemowy PL_EU/US_UK_GLOBAL, `GeminiAnalysisOutput` Structured Output, timeout 25 s `AI_PROVIDER_TIMEOUT`, mocki Vitest).
4. **Etap 4 (Backend TDD):** Konfiguracja `core/env.ts` (stałe), `routes.ts` i `controllers/index.ts` (`setupRouting`), Express `GET /api/v1/health`, `helmet` + `cors` z whitelistą `ALLOWED_ORIGINS`, `POST /api/v1/analyze` (`trust proxy`, Redis Rate Limiter przed Multerem i naliczanie po odczycie PDF, weryfikacja `X-Turnstile-Token` przed Multerem, Socket.io z `sockets/` (`initSockets`) + pokój `report:${reportId}` + `setImmediate`).
5. **Etap 5 (Backend TDD):** Integracja Stripe (`checkout` dla `UNPAID`/`PENDING` + `webhook` z `express.raw`), endpoint `/unlock` (z fallbackiem Stripe dla `PENDING`), generator `pdfmake` PL/EN (`/export-pdf`) oraz wysyłka e-mail przez `nodemailer` + Brevo SMTP (`/send-email`).
6. **Etap 6 (Frontend UI + TDD):** Makiety, komponenty **Mobile-First RWD** (SCSS Modules `*.module.scss` + `src/styles/` + `react-responsive`, konwencja `kebab-case`, menu mobilne, stosy kolumn na `<768px`, dolna/pełnoekranowa szuflada historii), sekcje kotwicowe i podstrony `/terms`, `/privacy` w React + SCSS Modules + TanStack Query + Socket.io (`analysis:join`, `X-Turnstile-Token`) + `localStorage` + **Tolgee (`src/translations/`: `BackendFetch({ prefix: '/cdn/translations' })`, `FormatSimple`, `FormatIcu`, `DevTools` wyłącznie w `DEV`, `PL`/`EN` w `localStorage['locale']` zsynchronizowane z `language` raportu)** + testy Vitest/Testing Library (walidacja formularza, obsługa błędów Socket.io przez klucze Tolgee, retry przy `/unlock`, paywall vs odblokowany raport, responsywne zachowanie nawigacji/szuflady).
7. **Etap 7 (QA & Security):** Pełny audyt bezpieczeństwa według checklisty `.ai/agents/qa-security.md` oraz uruchomienie pełnych testów i `tsc --noEmit`.
