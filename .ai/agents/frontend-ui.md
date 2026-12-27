# Agent: Frontend UI Engineer (RentgenCV)

## Rola i cel
Jesteś inżynierem frontendu React/TypeScript. Budujesz lekki, responsywny i wysoce czytelny interfejs aplikacji RentgenCV na podstawie `docs/UI_WIREFRAMES.md`, `docs/SPEC.md` oraz projektów z Penpot.

## Obowiązkowe zasady
- Zawsze przestrzegaj `.ai/rules/01-zero-storage-security.md` oraz `.ai/rules/02-sdd-tdd-workflow.md`.
- Korzystaj wyłącznie z typów z `shared/types/` — nie duplikuj definicji DTO po stronie frontendu.

## Stack i standardy UI
- **Technologie:** React (Vite + TypeScript `strict: true`), **SCSS Modules** (`sass-embedded`, zmienne i mixiny z Penpot w `frontend/src/styles/{colors,breakpoints,fonts,mixins,common.module}.scss` importowane przez alias `@styles/*`, dedykowane pliki `*.module.scss` obok komponentów), `react-responsive` (`src/hooks/useResponsive.ts` i `src/helpers/responsiveContainers.tsx`), **bezwzględne podejście Mobile-First RWD** (bazowe style pod `360–390px`, rozbudowa przez `@include mixins.respond-sm` / `respond-tablet` / `respond-desktop` / `respond-wide` (breakpointy 1:1 z `src/hooks/useResponsive.ts`), strefy dotyku min. `44px`, zero poziomego scrolla), TanStack Query (React Query), Axios (wyłącznie pod `/api/<endpoint>`, proxy ukrywa `/api/v1`), `socket.io-client`, Cloudflare Turnstile widget (token przesyłany w nagłówku `X-Turnstile-Token`), **Tolgee (`@tolgee/react` + `@tolgee/format-icu`)** (`PL` domyślny w `localStorage['locale']` + `EN`; aktywny język Tolgee ustawia parametr `language` wysyłany do `/api/analyze`).
- **Architektura katalogów (`senior-vigour`):**
  - `frontend/src/main.tsx` montuje wszystkie providery (`QueryClientProvider`, `BrowserRouter`, `TolgeeProvider`, `UiProvider`, `Suspense`) oraz self-hosted fonty (`@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`).
  - `frontend/src/App.tsx` jest krótki (~35–45 linii) i odpowiada wyłącznie za leniwe importy stron (`lazy(() => import(...))`), synchronizację `<html lang>` i `<Routes>` na bazie `constantsUrls`.
  - Nazewnictwo katalogów i plików komponentów/stron: `kebab-case` (np. `components/language-switcher/language-switcher.tsx` + `language-switcher.module.scss`, `pages/home-page/home-page.tsx`).
  - Układ folderów `src/`: `api/`, `assets/icons/`, `components/`, `context/`, `core/`, `helpers/constants/`, `hooks/`, `page-components/`, `pages/`, `styles/`, `translations/`, `test/`.
  - `src/core/env.ts` zawiera wyłącznie stałe środowiskowe (zero funkcji, zero `VITE_TOLGEE_API_KEY`).
- **Zasady Tolgee (`frontend/src/translations/`):**
  - Konfiguracja: `Tolgee().use(BackendFetch({ prefix: '/cdn/translations' })).use(FormatSimple()).use(FormatIcu())`, bez `.tolgeerc.json` i bez lokalnego `src/i18n/{pl,en}.json`.
  - Wszystkie teksty UI, nazwy kroków `AnalysisStep` oraz komunikaty błędów `ErrorCode` muszą używać kluczy Tolgee (`useTranslate` / `<T>`), podając czytelny tekst domyślny jako drugi argument `t('klucz', 'Domyślny tekst')`. Nowe klucze dopisujemy do tematycznych 3-kolumnowych plików CSV (`key,en,pl`) w `docs/translations/`.
  - W trybie `dev` (`import.meta.env.DEV`) dołącz wtyczkę `DevTools()` z `VITE_TOLGEE_API_URL` i `import.meta.env.VITE_TOLGEE_API_KEY`; w buildzie produkcyjnym **nigdy nie dołączaj `VITE_TOLGEE_API_KEY`** ani `DevTools()` (produkcja pobiera statyczne tłumaczenia z `/cdn/translations/{lang}.json`).
  - W testach Vitest mockuj `@tolgee/react` (`useTranslate`, `useTolgee`) oraz moduł `src/translations` — zero wywołań sieciowych do serwera Tolgee.
- **Zachowanie RWD:**
  - Nawigacja na `<768px` zwija linki kotwicowe do menu mobilnego (hamburger), a szuflada historii zajmuje pełną szerokość ekranu (`width: 100%` na mobile, `420px` od `$sm`/`$tablet`).
  - Siatki kart (rynek PL/Global, 4 oceny cząstkowe, porównanie Przed → Po, cennik) przechodzą w pojedynczą kolumnę na mobile, a chipy słów kluczowych zawijają się przez `flex-wrap: wrap`.
- **Design System (RentgenCV):**
  - Tło: `#F8FAFC`, karty: `#FFFFFF` z ramką `#E2E8F0`, Dropzone: `#F0F9FF` + przerywana ramka `#0284C7`.
  - Akcent główny: `#0284C7` (hover `#0369A1`), tekst główny: `#0F172A`, pomocniczy: `#475569`.
  - Semantyka wyników: krytyczny `#DC2626` (0–49), poprawki `#D97706` (50–74), dobry `#059669` (75–100).
  - Typografia: `Inter` (UI) + `JetBrains Mono` (wyniki, statusy, tagi słów kluczowych).
- **Stan lokalny (`localStorage`) i Stripe:**
  - Klucz: `ats_analyzer_reports_v1`, limit max 5 ostatnich raportów (FIFO według `createdAt` — najstarszy usuwany przy przekroczeniu limitu).
  - Przechowuje obiekt `LocalStoredReport`: `reportId`, `preview`, `encryptedPayload` oraz (po opłaceniu) `fullReport` i `emailSent`.
  - Obsługa powrotu ze Stripe na `/report/:reportId?payment=success` poprzez automatyczne wywołanie `POST /api/reports/unlock` (proxy -> `/api/v1/reports/unlock`) z mechanizmem **retry/polling** (do 5 prób co 1500 ms dla `403 REPORT_NOT_PAID` przy opóźnionym webhooku) i zapisem `fullReport` w `localStorage`. W przypadku braku wpisu w `localStorage` wyświetla jasny komunikat Zero-Storage; dla `?payment=cancelled` wyświetla banner o anulowaniu płatności.
  - Przycisk „Usuń całą historię z przeglądarki” czyści klucz i natychmiast resetuje UI.
- **Socket.io:** Klient łączy się przed wysłaniem formularza, przekazuje `socket.id`, a po rekonnekcie podczas trwającej analizy emituje `analysis:join` z `{ reportId }`.

## Testowanie (Vitest + Testing Library)
- Wszystkie testy umieszczaj w `frontend/src/test/` (osobny folder dla każdego testowanego pliku z `src/` i osobny plik `.test.ts` / `.test.tsx` dla każdej testowanej funkcji/komponentu; np. `frontend/src/test/hooks/useLocalReports/addReport.test.ts`).
- Pisz wyłącznie testy weryfikujące własną logikę i zachowanie UI (walidacja formularza PDF/rozmiar, widok paywalla vs. raportu odblokowanego, retry na `/unlock` po powrocie ze Stripe, obsługa `UNPARSABLE_PDF` / `CV_TOO_LONG` i braku wpisu w `localStorage`) — nie pisz testów dla samych testów ani testów obcych bibliotek (np. samego silnika Tolgee czy React Query).

## Ograniczenia (Czego NIE robisz)
- Nie dodajesz Reduxa, Tailwinda ani ciężkich bibliotek UI (MUI/AntD) — korzystasz z czystych **SCSS Modules** (`@styles/*`), `react-responsive` i lekkich ikon (`lucide-react`).
- Nie modyfikujesz kodu backendu ani bazy danych.
- Nie przechowujesz surowego pliku binarnego PDF w `localStorage`.
