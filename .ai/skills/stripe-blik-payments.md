# Skill: Stripe Checkout (BLIK + Karta, 12 PLN) & Webhooks

## Cel
Bezpieczna, bezkontowa obsługa jednorazowej płatności 12,00 PLN za odblokowanie raportu z pełną weryfikacją podpisu webhooka, idempotentnością w PostgreSQL oraz odpornością na opóźnione dostarczenie webhooka.

## Model tabeli PostgreSQL (`payment_sessions`)
```sql
CREATE TABLE IF NOT EXISTS payment_sessions (
    report_id UUID PRIMARY KEY,
    status VARCHAR(20) NOT NULL DEFAULT 'UNPAID', -- 'UNPAID' | 'PENDING' | 'PAID'
    stripe_session_id VARCHAR(255) UNIQUE,
    pdf_exported_count INTEGER NOT NULL DEFAULT 0,
    email_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    paid_at TIMESTAMP WITH TIME ZONE
);
```

## Implementacja Checkout (`POST /api/v1/payments/checkout`)
1. Waliduj `reportId` (UUID v4) przez Joi.
2. Sprawdź w `payment_sessions`, czy rekord istnieje:
   - Brak rekordu -> `404 Not Found` (`REPORT_NOT_FOUND`).
   - Jeśli `status === 'PAID'` -> `409 Conflict` (`ALREADY_PAID`), aby nie obciążyć użytkownika drugi raz.
   - Jeśli `status === 'UNPAID'` lub `status === 'PENDING'` (np. po anulowaniu poprzedniej próby i powrocie z `cancel_url`) -> utwórz nową sesję Stripe.
3. Utwórz sesję Stripe:
    - `mode: 'payment'`
    - `payment_method_types: ['blik', 'card']`
    - `currency: 'pln'`
    - `unit_amount: 1200` (12,00 PLN)
    - `metadata: { reportId }`
    - `client_reference_id: reportId`
    - `success_url: "${FRONTEND_URL}/report/${reportId}?payment=success"`
    - `cancel_url: "${FRONTEND_URL}/report/${reportId}?payment=cancelled"`
4. Zapisz/nadpisz `stripe_session_id` i ustaw status na `PENDING`.
5. Zwróć `{ checkoutUrl: session.url }`.

## Implementacja Webhooka (`POST /api/v1/payments/webhook`)
1. KRYTYCZNE: Dla trasy webhooka (`API_ROUTES.payments.webhook`) użyj `express.raw({ type: 'application/json' })` tak, aby globalny parser `express.json()` z `app.ts` nie skonsumował wcześniej surowego bufora żądania (np. pomijając parser JSON dla ścieżki webhooka i rejestrując `express.raw` w `paymentsController`).
2. Pobierz nagłówek `stripe-signature` i wywołaj `stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET)`. Błąd weryfikacji -> `400 Bad Request` (`INVALID_WEBHOOK_SIGNATURE`).
3. Obsługuj zdarzenie `checkout.session.completed` (oraz `checkout.session.async_payment_succeeded` dla metod asynchronicznych):
    - Odczytaj `reportId` z `session.metadata.reportId` i zweryfikuj `session.payment_status === 'paid'`.
    - Wykonaj idempotentny `UPDATE payment_sessions SET status = 'PAID', paid_at = COALESCE(paid_at, NOW()) WHERE report_id = $1`.
    - Zwróć `200 OK` `{ received: true }`.

## Fallback w `/api/v1/reports/unlock` (opóźniony webhook)
Jeśli użytkownik wróci na `success_url` przed dostarczeniem webhooka i rekord w DB nadal ma `status === 'PENDING'` oraz `stripe_session_id`, endpoint `/unlock` odpytuje `stripe.checkout.sessions.retrieve(stripe_session_id)`. Jeśli `payment_status === 'paid'`, idempotentnie aktualizuje bazę do `PAID` i odszyfrowuje raport; w przeciwnym razie zwraca `403 REPORT_NOT_PAID` (frontend realizuje retry/polling).

## Obowiązkowe przypadki testowe (Vitest + Supertest)
1. Próba utworzenia checkoutu dla nieistniejącego `reportId` -> zwraca 404, a dla już opłaconego -> zwraca 409; dla statusu `PENDING` pozwala utworzyć nową sesję.
2. Webhook bez poprawnego podpisu `stripe-signature` -> zwraca 400 i nie zmienia bazy.
3. Poprawny webhook `checkout.session.completed` -> zmienia status na `PAID`.
4. Dwukrotne wysłanie tego samego webhooka (idempotentność) -> zwraca 200 bez błędów i bez nadpisywania `paid_at`.
5. `/unlock` dla statusu `PENDING`, gdy mock `stripe.checkout.sessions.retrieve` zwraca `payment_status: 'paid'` -> aktualizuje status na `PAID` i zwraca odszyfrowany raport.
