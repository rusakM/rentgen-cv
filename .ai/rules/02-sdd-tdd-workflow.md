# .ai/rules/02-sdd-tdd-workflow.md
1. Źródłem prawdy jest `docs/SPEC.md` oraz `docs/UI_WIREFRAMES.md`. Jeśli wymaganie jest niejasne, zatrzymaj pracę i poproś o aktualizację specyfikacji zamiast zgadywać.
2. Bezwzględny cykl TDD (Vitest + Supertest na backendzie, Vitest + Testing Library na frontendzie):
   - KROK 1 (Red): Najpierw napisz testy jednostkowe/integracyjne dla danego modułu i uruchom je, potwierdzając błąd.
   - KROK 2 (Green): Napisz minimalny kod przechodzący testy.
   - KROK 3 (Refactor): Uporządkuj kod, zachowując zielone testy.
3. Organizacja i zakres testów:
   - Wszystkie testy znajdują się wyłącznie w dedykowanych katalogach `backend/src/test/` oraz `frontend/src/test/`.
   - Każdy testowany plik źródłowy ma swój dedykowany podfolder w `src/test/` (np. `src/test/services/reportCrypto/`), a **każda testowana funkcja/jednostka ma w nim osobny plik testowy** (np. `encrypt.test.ts`, `decrypt.test.ts`, `createPreview.test.ts`).
   - **Zakaz pisania testów dla samych testów** (brak pustych testów boilerplate'owych sprawdzających stałe lub placeholdery bez logiki).
   - **Zakaz testowania obcych bibliotek** (`pdfmake`, `pdf-parse`, `joi`, `node:crypto`, `tolgee`, itp.) — mockujemy zewnętrzne zależności przez DI i testujemy wyłącznie naszą logikę, walidacje, integrację oraz ścieżki błędów.
4. Zabrania się wywoływania prawdziwych API (Gemini, Stripe, Cloudflare Turnstile, SMTP, serwer Tolgee) w testach automatycznych — wstrzykuj zależności (Dependency Injection) i mockuj warstwy zewnętrzne w Vitest (dla `@tolgee/react` stosuj mocki zwracające tekst domyślny lub klucz).
5. Zakaz modyfikowania istniejących testów w celu ukrycia błędu w implementacji. Zakaz używania `any` w TypeScript.
6. Agenci nie mogą samodzielnie wykonywać operacji destrukcyjnych na bazie (`DROP`, `TRUNCATE`) ani wysyłać zmian na produkcję.
