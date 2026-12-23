# Skill: PDF ATS Parsing & Pre-check

## Cel
Bezpieczna walidacja przesłanego pliku PDF w pamięci RAM oraz symulacja odczytu warstwy tekstowej przez systemy ATS (wykrywanie skanów, „pustych” PDF-ów z Canvy i plików przekraczających limit znaków przed zużyciem tokenów AI).

## Wymagania implementacyjne
1. **Konfiguracja Multer (po Turnstile i sprawdzeniu limitu Redis):**
   - Middleware Multera uruchamia się **dopiero po** weryfikacji nagłówka `X-Turnstile-Token` i sprawdzeniu limitu IP w Redisie.
   - Wyłącznie `multer.memoryStorage()`.
   - `limits: { fileSize: 5 * 1024 * 1024, files: 1 }`.
2. **Weryfikacja Magic Bytes (obowiązkowa mimo sprawdzenia MIME):**
   - Sprawdź, czy początek bufora (`buffer.subarray(0, 5).toString('ascii')`) to dokładnie `%PDF-`. Jeśli nie -> błąd `INVALID_FILE_FORMAT` (HTTP 400).
3. **Ekstrakcja tekstu (`pdf-parse`):**
   - Importuj bezpiecznie `pdf-parse/lib/pdf-parse.js` (unika błędu inicjalizacji testowych zasobów paczki) z lokalnymi deklaracjami typów dla `strict: true`.
   - Przekaż `buffer` bezpośrednio do parsera wewnątrz bloku `try/catch`.
   - Jeśli plik jest zabezpieczony hasłem lub uszkodzony -> zwróć błąd domenowy `CORRUPTED_OR_ENCRYPTED_PDF` (`analysis:error`).
4. **Normalizacja i test „pułapki Canvy” (ATS Readability Pre-check):**
   - Usuń nadmiarowe białe znaki (`text.replace(/\s+/g, ' ').trim()`).
   - Policz długość oczyszczonego tekstu oraz liczbę słów.
   - **Warunek alarmowy (`UNPARSABLE_PDF`):** Jeśli `cleanedText.length < 100` lub liczba słów `< 15`, natychmiast przerwij proces i wyemituj zdarzenie Socket.io `analysis:error` z kodem `UNPARSABLE_PDF` (oraz `meta: { extractedChars: cleanedText.length }`). **Nie wywołuj API Gemini i nie naliczaj limitu w Redisie.**
5. **Ochrona przed zbyt długim tekstem (`CV_TOO_LONG`):**
   - Jeśli `cleanedText.length > 25000` (ok. 8–10 gęstych stron), **twardo odrzuć** plik zdarzeniem `analysis:error` z kodem `CV_TOO_LONG` (oraz `meta: { extractedChars: cleanedText.length, maxChars: 25000 }`). **Nie wywołuj API Gemini i nie naliczaj limitu w Redisie.**

## Obowiązkowe przypadki testowe (Vitest)
- Poprawny PDF z warstwą tekstową -> zwraca oczyszczony tekst i liczbę stron.
- Plik z rozszerzeniem `.pdf`, ale bez magic bytes `%PDF-` (np. plik tekstowy lub PNG) -> rzuca `INVALID_FILE_FORMAT`.
- Uszkodzony lub zaszyfrowany hasłem bufor PDF -> rzuca `CORRUPTED_OR_ENCRYPTED_PDF`.
- Poprawny PDF zawierający wyłącznie grafikę / mniej niż 100 znaków lub mniej niż 15 słów -> rzuca `UNPARSABLE_PDF`.
- Poprawny PDF z tekstem powyżej `25 000` znaków -> rzuca `CV_TOO_LONG`.
