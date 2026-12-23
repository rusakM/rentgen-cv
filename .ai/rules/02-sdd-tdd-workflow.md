# .ai/rules/02-sdd-tdd-workflow.md
1. Źródłem prawdy jest `docs/SPEC.md` oraz `docs/UI_WIREFRAMES.md`. Jeśli wymaganie jest niejasne, zatrzymaj pracę i poproś o aktualizację specyfikacji zamiast zgadywać.
2. Bezwzględny cykl TDD (Vitest + Supertest na backendzie, Vitest + Testing Library na frontendzie):
   - KROK 1 (Red): Najpierw napisz testy jednostkowe/integracyjne dla danego modułu i uruchom je, potwierdzając błąd.
   - KROK 2 (Green): Napisz minimalny kod przechodzący testy.
   - KROK 3 (Refactor): Uporządkuj kod, zachowując zielone testy.
3. Zabrania się wywoływania prawdziwych API (Gemini, Stripe, Cloudflare Turnstile, SMTP, serwer Tolgee) w testach automatycznych — wstrzykuj zależności (Dependency Injection) i mockuj warstwy zewnętrzne w Vitest (dla Tolgee używaj lokalnych `staticData`).
4. Zakaz modyfikowania istniejących testów w celu ukrycia błędu w implementacji. Zakaz używania `any` w TypeScript.
5. Agenci nie mogą samodzielnie wykonywać operacji destrukcyjnych na bazie (`DROP`, `TRUNCATE`) ani wysyłać zmian na produkcję.
