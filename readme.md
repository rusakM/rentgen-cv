# RentgenCV (`rentgencv.pl`)

**Prześwietl swoje CV, zanim odrzuci je automat ATS. Bez rejestracji, bez zapisywania danych na serwerze, bez lania wody.**

RentgenCV to bezstanowa (Zero-Storage) aplikacja webowa do technicznego i merytorycznego audytu CV pod kątem systemów ATS (*Applicant Tracking Systems*) oraz standardów rekrutacji korporacyjnych (Polska/UE vs. USA/UK/Global).

---

## Kluczowe funkcje (MVP v1.0)

* **Twardy test warstwy tekstowej PDF (Pułapka Canvy):** Zanim tekst trafi do AI, backend parsuje plik PDF dokładnie tak, jak robią to systemy ATS. Pliki wyeksportowane jako grafika lub z uszkodzonym kodowaniem znaków są natychmiast wyłapywane bez zużywania tokenów AI.
* **Świadomość rynku aplikacji:** Wybór rynku docelowego (`Polska / UE` lub `USA / UK / Global Remote`) dostosowuje reguły oceny (np. zdjęcie i klauzula RODO w Polsce vs. zakaz zdjęcia na rynkach anglosaskich).
* **Analiza dopasowania do ogłoszenia (Job Match):** Opcjonalne wklejenie treści oferty pracy odblokowuje weryfikację brakujących słów kluczowych (*hard skills*).
* **Procesowanie na żywo (Socket.io):** Transparentny podgląd etapów analizy w czasie rzeczywistym (fundament pod przyszły interaktywny kreator CV).
* **Model Freemium (Pay-per-report — 12 PLN):** Darmowy podgląd (wynik ATS 0–100, status czytelności PDF, 2 krytyczne błędy) oraz jednorazowe odblokowanie pełnego raportu przez Stripe Checkout (BLIK / Karta) z eksportem do pliku **PDF** i jednorazową wysyłką na **e-mail**.

---

## Architektura Zero-Storage (Prywatność i Bezpieczeństwo)

Aplikacja została zaprojektowana tak, aby **żadne dane osobowe (PII) ani treść CV nigdy nie były zapisywane po stronie serwera**:

1. **Przetwarzanie wyłącznie w RAM:** Multer działa w trybie `memoryStorage()` (limit 5 MB + weryfikacja magic bytes `%PDF-`).
2. **Szyfrowany Paywall bez bazy danych:** Po analizie pełny raport jest szyfrowany w pamięci RAM algorytmem **AES-256-GCM** (losowy 12B IV + `reportId` jako AAD) i odsyłany do `localStorage` w przeglądarce użytkownika.
3. **Minimalna baza PostgreSQL:** Tabela `payment_sessions` przechowuje wyłącznie zanonimizowane metadane transakcji (`report_id`, status płatności, `stripe_session_id`, licznik pobrań PDF, flagę wysyłki e-mail).
4. **Bezstanowy eksport PDF i e-mail:** Endpointy eksportu przyjmują zaszyfrowany token z przeglądarki, weryfikują status `PAID` w PostgreSQL, odszyfrowują raport w RAM i generują lekki PDF przez `pdfmake` (bez Puppeteera). Adres e-mail nie jest zapisywany ani logowany.

---

## Stack Technologiczny

* **Backend:** Node.js (v20+), TypeScript (`strict`), Express.js, Socket.io, Multer, Joi, `pdf-parse`, `pdfmake` (czcionka Roboto Latin-Ext), Nodemailer, `@google/genai` (`gemini-2.5-flash`), Stripe SDK.
* **Bazy danych i Cache:** PostgreSQL 16 (księgowość sesji płatności), Redis 7 (wyłącznie Rate Limiting per IP).
* **Frontend:** React (Vite + TypeScript), **SCSS Modules (`sass-embedded` + tokeny Penpot w `src/styles/`)**, `react-responsive`, TanStack Query, Axios (`/api/*` bez ujawniania `/api/v1`), `socket.io-client`, Cloudflare Turnstile, **Tolgee (`@tolgee/react` + `@tolgee/format-icu`, `BackendFetch('/cdn/translations')`, `PL` / `EN`)**, `localStorage`.
* **Infrastruktura:** Docker Compose (`postgres`, `redis`, `backend`) + Nginx na hoście serwujący statyczny build `frontend/dist/` (zoptymalizowane pod VPS **Mikrus** 1–2 GB RAM).
* **Testy i Metodologia:** Spec-Driven Development (SDD) + Test-Driven Development (TDD: **Vitest** + **Supertest** + **Testing Library**).

---

## Struktura Repozytorium

```text
.
├── .ai/                        # Konfiguracja środowiska agentów AI
│   ├── rules/                  # Twarde zasady (Zero-Storage, TDD/SDD, limity Mikrusa)
│   ├── agents/                 # Definicje ról (Architect, Backend TDD, Frontend UI, QA)
│   └── skills/                 # Instrukcje domenowe (PDF, AES-256-GCM, Gemini, Stripe)
├── deploy/nginx/               # Szablon konfiguracji vhosta dla Nginxa na hoście
├── docs/
│   ├── BUSINESS_CONCEPT.md     # Koncepcja biznesowa, KPI, ekonomia jednostkowa
│   ├── SPEC.md                 # Specyfikacja techniczna, kontrakty API i baza danych
│   ├── translations/           # Tematyczne pliki CSV (key,en,pl) gotowe do importu na serwer Tolgee
│   └── UI_WIREFRAMES.md        # Design System (tokeny Penpot/SCSS Modules) i makiety ekranów
├── shared/                     # Współdzielone typy TypeScript (czyste typy, alias @shared/*)
├── backend/                    # Niezależny projekt Node.js/Express (port 8081, src/ + src/test/, własny package.json)
├── frontend/                   # Niezależny projekt React + Vite (port 3000, src/ + src/test/, własny package.json)
├── docker-compose.yml          # Produkcja: postgres, redis, backend z limitami RAM pod Mikrusa
└── docker-compose.dev.yml      # Development: wspólny start postgres, redis i backend (hot-reload)
```

---

## Uruchomienie lokalne (Development)

### 1. Wymagania wstępne
* Node.js v20+
* Docker & Docker Compose
* Klucze API: Google AI Studio (Gemini), Stripe (Tryb testowy + Stripe CLI do webhooków), Cloudflare Turnstile (klucze testowe), serwer **Tolgee** (`VITE_TOLGEE_API_URL` + `VITE_TOLGEE_API_KEY` wyłącznie w trybie dev)

### 2. Konfiguracja zmiennych środowiskowych
Utwórz i uzupełnij lokalne pliki `backend/.env` (zmienne bazy, Redisa, port `8081`, `ALLOWED_ORIGINS=http://localhost:3000`, klucze API i SMTP) oraz `frontend/.env` (`VITE_*`).
*Wskazówka:* Klucz `REPORT_ENCRYPTION_KEY` (dokładnie 32 bajty w formacie hex) wygenerujesz poleceniem:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Start infrastruktury i aplikacji
```bash
# Uruchomienie całego stosu backendowego (postgres, redis, backend) w trybie dev
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

# Instalacja zależności i start frontendu Vite na porcie 3000 (osobny terminal)
cd frontend && npm install && npm run dev
```

### 4. Uruchomienie testów (TDD — Vitest)
Wszystkie testy działają bez wywoływania prawdziwych zewnętrznych API (pełne mockowanie Gemini, Stripe, Turnstile, SMTP oraz `@tolgee/react` w Vitest):
```bash
# Testy i typecheck backendu (unit + Supertest integration)
cd backend && npm test && npm run typecheck

# Testy i typecheck frontendu (Vitest + Testing Library)
cd frontend && npm test && npm run typecheck
```

---

## Workflow pracy z Agentami AI (SDD + TDD)

Projekt rozwijany jest w oparciu o dokumentację w `docs/` oraz reguły w `.ai/`:
1. **Źródłem prawdy** są pliki `docs/SPEC.md` oraz `docs/UI_WIREFRAMES.md`.
2. Każdy nowy moduł backendowy powstaje w ścisłym cyklu **Red → Green → Refactor** (Vitest).
3. Przed scaleniem zmian kod przechodzi weryfikację checklisty bezpieczeństwa przez agenta `.ai/agents/qa-security.md` (weryfikacja Zero-Storage, AAD w AES-256-GCM oraz limitów RAM).