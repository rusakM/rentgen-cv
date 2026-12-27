# UI_WIREFRAMES.md — RentgenCV (Design System i Makiety Ekranów)

> **Hierarchia dokumentów:** W przypadku rozbieżności wizualnych pomiędzy szkicem koncepcyjnym `docs/sketch.jpeg` a niniejszym plikiem, **źródłem prawdy dla implementacji pozostaje `UI_WIREFRAMES.md` oraz `docs/SPEC.md`** (np. wieloliniowe `textarea` z licznikiem znaków oraz widoczny widget Cloudflare Turnstile).

## 1. Design System (Tokeny pod Penpot i SCSS Modules)
- **Kierunek wizualny:** Medyczno-techniczny minimalizm („Rentgen”). Wysoki kontrast, czysta siatka, zero zbędnych ozdobników. Narzędzie diagnostyczne, nie kolorowy kreator.
- **Paleta kolorów:**
  - Tło główne strony: `#F8FAFC` (`slate-50`)
  - Tło kart: `#FFFFFF` z obramowaniem `1px solid #E2E8F0` (`slate-200`)
  - Strefa Dropzone PDF: tło `#F0F9FF` (`sky-50`), ramka `2px dashed #0284C7` (`sky-600`)
  - Kolor główny (Akcja / Rentgen): `#0284C7` (`sky-600`), hover `#0369A1` (`sky-700`), akcent skanera `#06B6D4` (`cyan-500`)
  - Tekst główny / nagłówki: `#0F172A` (`slate-900`)
  - Tekst pomocniczy: `#475569` (`slate-600`)
  - Badge Zero-Storage: tło `#ECFDF5` (`emerald-50`), tekst i kropka `#059669` (`emerald-600`)
  - Kolory semantyczne oceny ATS:
    - Krytyczny (0–49): `#DC2626` (`red-600`)
    - Wymaga poprawek (50–74): `#D97706` (`amber-600`)
    - Gotowe do wysyłki (75–100): `#059669` (`emerald-600`)
- **Typografia:**
  - UI / Tekst: `Inter` (H1: `26px` mobile -> `36px` desktop / Bold, H2: `18px` mobile -> `20px` desktop / SemiBold, body: `14px–15px / Regular`)
  - Dane diagnostyczne: `JetBrains Mono` (wyniki `62/100`, tagi słów kluczowych, etykiety kroków)
- **Siatka i zaokrąglenia:**
  - Kontener nawigacji: max `1140px`; główna karta formularza: max `760px`; widok raportu: max `1040px`.
  - Zaokrąglenia kart: `12px–16px`; przyciski i pola formularza: `8px`.
- **Strategia RWD (Mobile-First):**
  - **Bazowy viewport projektowy:** `360px–390px` (1 kolumna, padding boczny `16px` / `px-4`, zero poziomego scrolla).
  - **Breakpointy SCSS (`@styles/breakpoints.scss` 1:1 z `src/hooks/useResponsive.ts`):** bazowe style Mobile-First (`360–390px`, `$mobile-small-max: 480px`, `$mobile-max: 767px`) -> `$sm` (`640px`, np. przejście przycisków/siatek w 2 kolumny) -> `$tablet` (`768px`, nawigacja desktop, 2-kolumnowe porównania Przed/Po, siatka 2×2 ocen, cennik; `$tablet-max: 1023px`) -> `$desktop` (`1024px`, 3 kolumny kart pod formularzem) -> `$wide` (`1280px`). Do warunkowego renderowania widoków służą hooki `src/hooks/useResponsive.ts` oraz kontenery `src/helpers/responsiveContainers.tsx`.
  - **Strefy dotyku (Touch Targets):** Wszystkie przyciski, kafelki wyboru rynku, przełącznik `PL | EN` oraz przyciski w szufladzie mają wysokość min. `44px`.
  - **Zawijanie treści:** Tagi słów kluczowych używają `flex-wrap`, długie nazwy plików i tokeny `truncate` / `break-words`.

---

## 2. Wspólna Nawigacja (Header & Footer)
- **Header (wysokość `64px`, sticky, tło `#FFFFFF/90` z `backdrop-blur`):**
  - **Mobile (`< 768px`):** Lewa strona: Logo **RentgenCV**; Prawa strona: kompaktowy przycisk **„Raporty (X)”** (ikona + licznik), przełącznik `PL | EN` oraz przycisk menu hamburger (`☰`), który otwiera rozwijany panel z linkami kotwicowymi (`Jak to działa`, `Cennik`, `Bezpieczeństwo (Zero-Storage)`).
  - **Desktop (`>= 768px`):** Logo po lewej, linki kotwicowe na środku (`/#jak-to-dziala`, `/#cennik`, `/#bezpieczenstwo`), po prawej przycisk **„Moje raporty (X)”** i przełącznik `PL | EN`.
  - **Przełącznik języka (`PL | EN`):** Zarządzany przez **Tolgee (`@tolgee/react` + `src/translations/`)** — wywołuje `tolgeeConfig.changeLanguage('pl' | 'en')`, zapisuje język w `localStorage` pod kluczem `'locale'` oraz ustawia parametr `language: 'PL' | 'EN'` wysyłany do `/api/analyze` (przez proxy na `/api/v1/analyze`). Wszystkie etykiety UI, etapy Socket.io i komunikaty błędów (`ErrorCode`) korzystają z kluczy Tolgee z domyślnym tekstem przekazywanym jako drugi argument `t(key, defaultValue)`.
- **Footer (minimalistyczny):**
  - Mobile: układ pionowy wyśrodkowany (komunikat Zero-Storage nad rzędem linków); Desktop: układ poziomy (`justify-between`).
  - Komunikat: *„Zero-Storage: Pliki CV są przetwarzane wyłącznie w pamięci RAM i nigdy nie są zapisywane na serwerze.”*
  - Linki:
    - `Regulamin` -> trasa `/terms` (lekka podstrona z szablonem regulaminu do uzupełnienia danymi właściciela).
    - `Polityka prywatności` -> trasa `/privacy` (lekka podstrona z szablonem polityki Zero-Storage/RODO).
    - `Kontakt` -> link `mailto:` (lub prosty modal z adresem kontaktowym).

---

## 3. Ekran 1: Strona Główna + Formularz Skanowania (`/`)
Układ jednokolumnowy, wyśrodkowany (max `760px`), kluczowa akcja widoczna od razu bez przewijania.

1. **Sekcja Hero:**
   - Badge u góry: `● Bez rejestracji • Zero zapisu na serwerze`
   - Nagłówek H1: **Prześwietl swoje CV, zanim odrzuci je automat ATS.**
   - Podtytuł: *Sprawdź czytelność PDF, brakujące słowa kluczowe i konkretne błędy w 10 sekund — bez lania wody.*
2. **Główna Karta Formularza:**
   - **Krok 1 — Prześwietlenie pliku (Dropzone):**
     - Duże pole Drag & Drop z ikoną skanera PDF: *„Przeciągnij plik PDF lub kliknij, aby wybrać (maks. 5 MB)”*.
     - Po wybraniu pliku: nazwa pliku, rozmiar w KB/MB, przycisk `Usuń`. Walidacja po stronie klienta (rozszerzenie `.pdf`, rozmiar `<= 5 MB`).
   - **Krok 2 — Wybór rynku docelowego (2 kafelki radio):**
     - Na mobile (`< 640px`): układ 1-kolumnowy (kafelki jeden pod drugim); na `sm:`/`md:` 2 kolumny obok siebie.
     - Opcja A (domyślna): **Polska / UE** *(standardy europejskie, klauzula RODO, zdjęcie akceptowane)*.
     - Opcja B: **USA / UK / Global Remote** *(rygorystyczne normy anglosaskie, zakaz zdjęcia, filtry ATS)*.
   - **Krok 3 — Treść ogłoszenia (Opcjonalna):**
     - Rozwijany akordeon: `+ Wklej treść ogłoszenia o pracę (zalecane — odblokuje analizę słów kluczowych)`.
     - Po rozwinięciu: `textarea` z licznikiem znaków (`0 / 10 000`).
   - **Zabezpieczenie i CTA:**
     - Widget **Cloudflare Turnstile** (token wysyłany w nagłówku HTTP `X-Turnstile-Token`).
     - Przycisk pełnej szerokości (`#0284C7`): **Prześwietl moje CV za darmo →** (aktywny przy poprawnym pliku PDF, ważnym tokenie Turnstile i aktywnym połączeniu Socket.io).
     - Obsługa błędów synchronicznych HTTP w alercie pod przyciskiem: `RATE_LIMIT_EXCEEDED` (429 — wykorzystano 3 darmowe skany w ciągu 24h), `TURNSTILE_FAILED` (403 — odświeżenie widgetu), `INVALID_FILE_FORMAT` / `FILE_TOO_LARGE` (400).
     - Mikro-tekst: *Darmowy podgląd zawiera wynik ATS, test czytelności PDF i 2 kluczowe błędy.*
3. **Sekcja pod formularzem (`#jak-to-dziala`, 1 kolumna mobile -> 3 kolumny `lg:`):**
   - Karta 1: **Test warstwy tekstowej PDF** (wykrywanie pustych PDF-ów z Canvy).
   - Karta 2: **Konkrety zamiast obowiązków** (weryfikacja liczb i metody XYZ/STAR).
   - Karta 3: **Dopasowanie do ogłoszenia** (brakujące kompetencje twarde).
4. **Sekcja Cennik (`#cennik`):**
   - Na mobile (`< 768px`) 1 kolumna; na `md:` 2 karty obok siebie: **Darmowy podgląd (0 PLN)** vs **Pełny raport (12 PLN jednorazowo)**.
5. **Sekcja Bezpieczeństwo (`#bezpieczenstwo`):**
   - Zwięzłe 3 filary Zero-Storage (układ pionowy na mobile -> poziomy na desktopie): przetwarzanie wyłącznie w RAM, brak kont i zapisu CV na serwerze, szyfrowanie AES-256-GCM w przeglądarce użytkownika.

---

## 4. Ekran 2: Procesowanie na żywo (Socket.io) i Stany Błędów
Zastępuje formularz w tej samej karcie (`760px`).

- **Stan normalny (Progress Stepper):**
  - Pasek postępu `0% -> 100%` w kolorze `#0284C7` + procent w `JetBrains Mono`.
  - Pionowa lista 4 kroków ze statusami (oczekuje / aktywny spinner / zielony ptaszek):
    1. `VALIDATING` — Weryfikacja bezpieczeństwa i struktury pliku PDF...
    2. `EXTRACTING` — Symulacja odczytu przez parser ATS (ekstrakcja tekstu)...
    3. `AI_ANALYZING` — Analiza merytoryczna pod kątem rynku [Polska / UE lub USA / UK]...
    4. `FINALIZING` — Szyfrowanie pełnego raportu i przygotowanie wyniku...
- **Stan błędu specjalnego (`UNPARSABLE_PDF`):**
  - Czerwona karta alarmowa: **ALARM ATS: Twój plik PDF jest pusty dla maszyn!**
  - Opis: *Parser wyciągnął tylko X znaków. Prawdopodobnie wyeksportowałeś CV jako obrazek lub ze złym kodowaniem czcionek (częsty błąd w Canvie).* (Nie zużywa limitu 3 darmowych skanów).
  - Przycisk: `Wgraj poprawiony plik PDF`.
- **Pozostałe stany błędów asynchronicznych (`analysis:error`):**
  - `CORRUPTED_OR_ENCRYPTED_PDF`: Informacja, że plik PDF jest uszkodzony lub zabezpieczony hasłem (systemy ATS go odrzucą). Przycisk powrotu do formularza.
  - `CV_TOO_LONG`: Informacja o przekroczeniu limitu `25 000` znaków (~8–10 stron) i zachęta do skrócenia CV do zwięzłego formatu. Przycisk powrotu do formularza.
  - `AI_PROVIDER_TIMEOUT` / `AI_ANALYSIS_FAILED`: Czytelny komunikat o chwilowym błędzie silnika AI i przycisk `Spróbuj ponownie`.

---

## 5. Ekran 3: Raport — Widok Freemium + Paywall (`/report/:reportId`)
Kontener `1040px`.

- **Banner powrotu ze Stripe (gdy obecny query param):**
  - `?payment=cancelled`: Subtelny banner ostrzegawczy: *„Płatność została anulowana. Nadal możesz odblokować pełny raport poniżej.”*
  - `?payment=success`: Stan ładowania podczas automatycznego wywołania `POST /api/v1/reports/unlock` (z retry/pollingiem): *„Potwierdzamy Twoją płatność i odblokowujemy raport...”*.
  - **Brak danych w `localStorage`:** Jeśli użytkownik otworzył link w innej przeglądarce / trybie incognito, wyświetla kartę informacyjną: *„Zaszyfrowany raport nie znajduje się w pamięci tej przeglądarki (Zero-Storage — nie przechowujemy kopii na serwerze).”*
- **Część A: Jawna (Darmowy podgląd):**
  1. **Banner Wyniku (Hero Raportu):**
     - Mobile (`< 768px`): układ pionowy wyśrodkowany (kołowy wskaźnik wyniku -> pigułka `✓ PDF czytelny dla ATS` -> werdykt AI); Desktop (`md:`): 3-kolumnowy układ poziomy.
     - Lewa strona / góra: Kołowy wskaźnik wyniku `overallScore` (np. `62 / 100` w `JetBrains Mono` + kolorowa etykieta statusu).
     - Środek: Surowy werdykt AI (`summary`, 2–3 zdania).
     - Prawa strona: Pigułka statusu technicznego `✓ PDF czytelny dla ATS`.
  2. **Najważniejsze błędy krytyczne (Darmowe):**
     - 2 pierwsze karty z `criticalIssues` (czerwona ikona + konkretny opis).
     - Informacja pod spodem: `+ jeszcze [N] wykrytych błędów w pełnym raporcie` (oraz podsumowanie liczby zablokowanych przepisań i ew. brakujących słów kluczowych, gdy `hasJobDescription === true`).
- **Część B: Zablokowana za Paywallem (Blur + Karta CTA):**
  - Rozmyty szkielet reszty raportu + **Karta Paywalla**:
  - Nagłówek: **Odblokuj pełny raport RentgenCV**
  - Lista 4 korzyści: pełna lista błędów i oceny w 4 kategoriach, propozycje przepisania punktów (Przed → Po), brakujące słowa kluczowe z ogłoszenia, **eksport do PDF + wysyłka na Twój e-mail**.
  - Główny przycisk CTA: **Odblokuj pełny raport — 12 zł (BLIK / Karta)**
  - Mikro-tekst: *Jednorazowa płatność przez Stripe. Zero subskrypcji. Zero rejestracji.*

---

## 6. Ekran 4: Raport — Widok Odblokowany (Po płatności Stripe)
Ten sam układ co Ekran 3, bez rozmycia, z nowym górnym paskiem akcji:

1. **Pasek Akcji (Action Bar):**
   - Mobile (`< 640px`): przyciski pełnej szerokości ułożone w stos (`Pobierz raport PDF`, `Wyślij PDF na e-mail`, poniżej `Nowy skan`); Desktop (`sm:`/`md:`): pasek poziomy.
   - Przycisk główny (`#0284C7`): **Pobierz raport PDF** (`POST /api/v1/reports/export-pdf`).
   - Przycisk drugorzędny: **Wyślij PDF na e-mail** (otwiera modal z polem e-mail i komunikatem: *„Wyślemy PDF jednorazowo i natychmiast zapomnimy Twój adres”*; na mobile modal ma szerokość `calc(100vw - 32px)`; po wysyłce przycisk zmienia się w `✓ Wysłano na e-mail`).
   - Przycisk tekstowy po prawej: **Nowy skan**.
2. **Siatka 4 ocen cząstkowych:** 1 kolumna na mobile -> 2×2 na `md:`, 4 paski postępu `0–100` (`Czytelność ATS`, `Osiągnięcia i liczby`, `Dopasowanie słów kluczowych` [lub etykieta `Brak ogłoszenia` gdy `null`], `Struktura i formatowanie`).
3. **Brakujące słowa kluczowe:**
   - Gdy `hasJobDescription === false`: zachęta do wklejenia ogłoszenia przy kolejnym skanie.
   - Gdy `hasJobDescription === true` i `missingKeywords.length === 0`: zielony komunikat potwierdzający pełne dopasowanie słów kluczowych.
   - Gdy `missingKeywords.length > 0`: zawijane tagi/chipy (`flex-wrap`) w `JetBrains Mono`.
4. **Pełna lista błędów krytycznych:** Wszystkie wykryte błędy.
5. **Sekcja „Przepisanie punktów (Przed → Po)”:**
   - Mobile (`< 768px`): pionowy stos (`Obecna wersja` nad `Sugerowaną poprawką pod ATS`); Desktop (`md:`): karty dwukolumnowe:
     - Lewa/góra (pastelowa czerwień): **Obecna wersja** (`original`).
     - Prawa/dół (pastelowa zieleń): **Sugerowana poprawka pod ATS** (`improved`) + przycisk `Kopiuj`.
     - Stopka karty: Krótkie uzasadnienie (`reason`).
6. **Plan działania krok po kroku:** Numerowana checklista priorytetów do wdrożenia.

---

## 7. Ekran 5: Szuflada Historii Lokalnej (`localStorage` Drawer)
Wysuwana z prawej strony po kliknięciu „Moje raporty” w nagłówku (na mobile szerokość `100vw`, na desktop `420px`):
- Nagłówek: **Zapisane w tej przeglądarce (max 5)**
- Informacja: *Raporty są przechowywane wyłącznie lokalnie na Twoim urządzeniu.*
- Lista kart: Data skanu, wynik (`62/100`), status (`Darmowy podgląd` / `Odblokowany`), przycisk `Otwórz`.
- Stopka szuflady (czerwony przycisk): **Usuń całą historię z przeglądarki**.
