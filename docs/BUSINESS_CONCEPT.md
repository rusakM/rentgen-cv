# BUSINESS_CONCEPT.md — RentgenCV (rentgencv.pl)

## 1. Podsumowanie wykonawcze
**RentgenCV** (`rentgencv.pl`) to bezstanowa aplikacja webowa służąca do szybkiego, konkretnego audytu CV pod kątem systemów ATS (Applicant Tracking Systems) oraz realiów rekrutacji korporacyjnych. Narzędzie łączy twardy test techniczny pliku PDF (parsowalność warstwy tekstowej) z analizą AI dopasowaną do konkretnego ogłoszenia o pracę oraz rynku docelowego (Polska/UE vs. USA/UK/Global).

**Hasło przewodnie (Tagline):** *Prześwietl swoje CV, zanim odrzuci je automat ATS. Bez rejestracji, bez zapisywania danych, bez lania wody.*

---

## 2. Cele projektu i metryki sukcesu (KPI)
1. **Cel biznesowy (Priorytet):** Walidacja modelu mikrotransakcji (Pay-per-report) — sprawdzenie realnej skłonności kandydatów do zapłaty za zautomatyzowany audyt CV, z potencjałem na pokrycie kosztów infrastruktury i poboczny przychód.
2. **Cel inżynierski i rekrutacyjny:** Dostarczenie produkcyjnego, dopracowanego systemu (Node.js/TS, PostgreSQL, Redis, Socket.io, Stripe, Docker, TDD/SDD) jako silnej wizytówki technicznej.

### KPI po 30 dniach od wdrożenia:
* **Wolumen analiz:** Liczba przeanalizowanych CV w miesiącu (cel startowy z ruchu organicznego: 100+ darmowych skanów).
* **Konwersja Free-to-Paid:** Procent użytkowników kupujących pełny raport za 12 PLN po zobaczeniu darmowego podglądu (benchmark rynkowy: 3%–7%).
* **Stabilność ścieżki płatnej:** Skuteczność odblokowania raportu po płatności oraz pobrania PDF / wysyłki na e-mail.

---

## 3. Grupa docelowa i pozycjonowanie
* **Rdzeń (Early Adopters):** Specjaliści IT (programiści, testerzy, analitycy, DevOps, PM) — aktywni na LinkedInie, świadomi działania ATS, często aplikujący w języku angielskim.
* **Szersza grupa:** Pracownicy biurowi i korporacyjni (finanse, marketing, sprzedaż B2B, HR, administracja).
* **Ton komunikacji:** Bezpośredni, techniczny, konkretny („rekruter bez lania wody”). Zamiast ogólników — wskazanie konkretnego błędu w zdaniu i gotowa propozycja przepisania językiem osiągnięć (metoda XYZ / STAR).

---

## 4. Propozycja wartości (UVP) — Przewaga nad darmowym ChatGPT
1. **Prawdziwy „rentgen” pliku PDF:** Zanim tekst trafi do AI, backend parsuje go w sposób zbliżony do systemów ATS. Jeśli plik (np. wyeksportowany z Canvy) ma uszkodzoną warstwę tekstową lub zapisany jest jako grafika, użytkownik natychmiast dostaje alert.
2. **Świadomość rynku aplikacji:** Dedykowany wybór docelowego rynku (**Polska / UE** vs. **USA / UK / Global Remote**) zmienia kryteria oceny (np. zdjęcie i klauzula RODO w PL vs. zakaz umieszczania zdjęcia na rynkach anglosaskich).
3. **Analiza pod konkretne ogłoszenie (Job Match):** Opcjonalne wklejenie oferty pracy pozwala wyliczyć dopasowanie i wypunktować brakujące słowa kluczowe.
4. **Radykalna prywatność (Zero-Storage):** Brak kont, brak rejestracji, brak zapisu CV, raportu i adresu e-mail na serwerze. Przetwarzanie odbywa się w RAM, a zablokowany raport wraca do przeglądarki użytkownika jako ładunek zaszyfrowany AES-256-GCM.
5. **Gotowy artefakt do zachowania:** Eksport opłaconego raportu do czytelnego pliku PDF oraz opcjonalna wysyłka na podany adres e-mail.

---

## 5. Zakres MVP v1.0 i Roadmapa

### MVP v1.0 (Start na rynku polskim):
* Interfejs dwujęzyczny (PL domyślny + EN), obsługa CV w obu językach.
* Formularz: upload PDF (max 5 MB), wybór rynku (`Polska / UE` lub `USA / UK / Global`), opcjonalna treść ogłoszenia, Cloudflare Turnstile.
* Podgląd etapów analizy na żywo przez Socket.io (fundament pod przyszły czat/kreator).
* **Darmowy podgląd:** Ogólny wynik ATS (0–100), status parsowalności PDF, 2 pierwsze krytyczne błędy.
* **Pełny raport (12 PLN):** Oceny cząstkowe, pełna lista błędów, brakujące słowa kluczowe, przepisane punkty CV (przed/po), plan działania, eksport PDF i wysyłka na e-mail.
* Zapis historii ostatnich raportów lokalnie w `localStorage` z przyciskiem natychmiastowego usunięcia.

### Roadmapa po walidacji:
* **v1.1:** Pakiet 3 skanów (np. 25 PLN — przed poprawkami, po poprawkach i pod drugą ofertę).
* **v1.2:** Ekspansja zagraniczna (osobny cennik USD/EUR i przejście na Merchant of Record typu Paddle / Lemon Squeezy dla obsługi podatków zagranicznych B2C).
* **v2.0:** Interaktywny kreator i edycja CV z czatem AI oparty o gotową warstwę WebSockets.

---

## 6. Model biznesowy, ekonomia i formalności
* **Cena startowa:** **12,00 PLN** za jednorazowe odblokowanie pełnego raportu (Stripe Checkout: BLIK + karta).
* **Forma prawna:** **Działalność nierejestrowana** (sprzedaż na rynek polski eliminuje obowiązek rejestracji do VAT-OSS na etapie walidacji).
* **Unit Economics (na 1 sprzedany raport):**
  * Przychód: 12,00 PLN
  * Prowizja Stripe (BLIK / karta UE ~1,5% + 1,00 PLN): ok. -1,18 PLN
  * Koszt API Gemini Flash (darmowy tier Google AI Studio na start, docelowo z buforem na skany darmowe): 0,00 – 0,15 PLN
  * **Marża jednostkowa:** ok. **10,65 – 10,82 PLN (~89%)** na pokrycie serwera Mikrus i zysk.

---

## 7. Strategia Go-To-Market (0 PLN na reklamy)
1. **LinkedIn (Building in Public):** Publikacja kulis powstania RentgenCV (architektura Zero-Storage/AES-256-GCM, TDD z agentami AI) oraz konkretnych case studies („dlaczego CV z Canvy są puste dla ATS”).
2. **Społeczności:** Polskie grupy IT i karierowe na Facebooku oraz Reddit (`r/programowanie`, `r/Polska`).
3. **Brak bloga AI na starcie:** Oszczędność czasu przy pracy kilka godzin tygodniowo — SEO dopiero po walidacji, wyłącznie jako wąskie poradniki techniczne.

---

## 8. Kluczowe ryzyka i mitygacja
* **Boty i drenaż API:** Cloudflare Turnstile (nagłówek HTTP przed Multerem) + Redis Rate Limiter (sprawdzany na wejściu, naliczany po udanym odczycie warstwy tekstowej PDF — max 3 udane analizy / 24h na IP).
* **Niespójność ocen AI:** `temperature: 0.1`, wymuszony JSON Schema (Structured Output) i twarda rubryka punktacji w prompcie.
* **Ograniczenia RAM na Mikrusie:** Lekki `pdfmake` zamiast Puppeteera, brak cache'owania raportów w Redisie, twarde limity pamięci dla kontenerów w Docker Compose.
* **Próba obejścia Paywalla:** Szyfrowanie pełnego raportu algorytmem AES-256-GCM z przypisaniem `reportId` jako AAD (uniemożliwia odszyfrowanie cudzego raportu jednym opłaconym ID).