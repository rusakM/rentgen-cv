# Skill: Stateless PDF Generation (`pdfmake`) & One-Shot Email Delivery (`nodemailer` + Brevo SMTP)

## Cel
Wygenerowanie estetycznego raportu PDF w pamięci RAM (przy minimalnym zużyciu pamięci pod Mikrusa) w języku raportu (`PL` lub `EN`) oraz opcjonalna jednorazowa wysyłka na adres e-mail przez `nodemailer` (Brevo SMTP) bez zapisywania adresu i treści raportu na serwerze.

## Zasada bezpieczeństwa wejścia (Kluczowa)
Zarówno `/api/v1/reports/export-pdf`, jak i `/api/v1/reports/send-email` przyjmują `{ reportId, encryptedPayload }` (a nie jawny JSON z frontendu!).
1. Backend sprawdza w PostgreSQL, czy `payment_sessions` dla `reportId` istnieje (`404 REPORT_NOT_FOUND`) i ma `status === 'PAID'` (`403 REPORT_NOT_PAID`).
2. Backend samodzielnie odszyfrowuje `encryptedPayload` przez `ReportCryptoService.decrypt(reportId, encryptedPayload)`.
   - **Korzyść:** 100% gwarancji, że nikt nie użyje Twojego serwera do generowania PDF-ów z dowolnym obcym tekstem ani do wysyłania spamu przez Twój SMTP.

## Generowanie PDF (`pdfmake` — bez Puppeteera!)
- **Czcionki (KRYTYCZNE dla języka polskiego):** Użyj wbudowanej lub dołączonej czcionki `Roboto` (Regular, Medium/Bold) z pełnym zestawem znaków Latin-Extended (`ą, ć, ę, ł, ń, ó, ś, ź, ż`). Nie używaj standardowych fontów Type1 (Helvetica), ponieważ psują polskie znaki.
- **Dwujęzyczność (`report.language` + Tolgee cache):** Etykiety sekcji PDF (`pdf.*`) i treści e-maila (`email.*`) są przechowywane w Tolgee i eksportowane do gitignore'owanego katalogu `backend/src/cache/translations/{pl,en}.json` (z bezpiecznym fallbackiem domyślnym w `translationService.ts`); nazwa pliku to `RentgenCV-Raport.pdf` dla `PL`, `RentgenCV-Report.pdf` dla `EN`.
- **Limity nadużyć:** Przed wygenerowaniem sprawdź `pdf_exported_count < 10` (`429 PDF_EXPORT_LIMIT_REACHED`), a po sukcesie wykonaj `UPDATE payment_sessions SET pdf_exported_count = pdf_exported_count + 1 WHERE report_id = $1`.
- **Struktura PDF (zgodna z Design Systemem RentgenCV):**
  - Nagłówek z nazwą **RentgenCV** (`rentgencv.pl`), datą analizy i wynikiem ogólnym (`overallScore / 100`).
  - Tabela 4 ocen cząstkowych.
  - Sekcje: Werdykt, Krytyczne błędy, Brakujące słowa kluczowe (lub informacja o braku ogłoszenia przy `hasJobDescription === false`), Przepisanie punktów (Przed -> Po + Uzasadnienie), Plan działania.
- **Zwracanie w HTTP:** Strumień/Bufor z nagłówkami `Content-Type: application/pdf` oraz `Content-Disposition: attachment; filename="RentgenCV-Raport.pdf"` (lub `RentgenCV-Report.pdf` dla `EN`).

## Jednorazowa wysyłka e-mail (`POST /api/v1/reports/send-email`)
1. Waliduj `email` przez `Joi.string().email().max(254).required()`.
2. W warunkowym UPDATE atomowo zablokuj ponowną wysyłkę (ochrona przed race condition):
   `UPDATE payment_sessions SET email_sent = TRUE WHERE report_id = $1 AND status = 'PAID' AND email_sent = FALSE RETURNING report_id`
   - Jeśli nie zwrócono wiersza -> sprawdź, czy brak rekordu (`404 REPORT_NOT_FOUND`), raport nieopłacony (`403 REPORT_NOT_PAID`), czy mail już wysłany (`409 EMAIL_ALREADY_SENT`).
3. Wygeneruj bufor PDF przez `PdfReportService` i wyślij go jako załącznik przez `EmailService` oparte o `nodemailer` skonfigurowane pod **Brevo SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`), ze zlokalizowanym (`PL`/`EN`) tematem i zwięzłą treścią wiadomości.
   - Jeśli wysyłka SMTP zwróci błąd -> cofnij flagę `email_sent = FALSE` i zwróć `502 EMAIL_DELIVERY_FAILED`, aby użytkownik mógł spróbować ponownie.
4. **Zero-Storage:** Nie zapisuj adresu e-mail nigdzie w bazie ani w logach (loguj wyłącznie `reportId` i status `EMAIL_DISPATCHED`).

## Obowiązkowe przypadki testowe (Vitest)
- `PdfReportService` buduje definicję dokumentu z fontem `Roboto`, zachowuje polskie znaki diakrytyczne, poprawnie przełącza etykiety dla wersji `PL` oraz `EN` (w tym wariant `hasJobDescription === false`) i przekazuje ją do zamockowanego generatora `pdfmake` (bez testowania samej biblioteki `pdfmake`).
- `export-pdf` odrzuca nieopłacony `reportId` (403), brakujący `reportId` (404) oraz przekroczony limit 10 pobrań (429).
- `send-email` wysyła maila z załącznikiem PDF przez mock transportera `nodemailer` za pierwszym razem i zwraca 409 przy drugiej próbie.
- Gdy mock `EmailService` rzuci błąd SMTP, flaga `email_sent` wraca na `false` i zwracane jest `502 EMAIL_DELIVERY_FAILED`.
