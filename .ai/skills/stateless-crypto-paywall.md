# Skill: Stateless Crypto Paywall (AES-256-GCM + AAD)

## Cel
Umożliwienie działania modelu Freemium bez zapisywania treści raportu po stronie serwera. Pełny raport wraca do przeglądarki użytkownika w formie zaszyfrowanej i może zostać odszyfrowany dopiero po potwierdzeniu płatności w PostgreSQL.

## Specyfikacja kryptograficzna (`node:crypto`)
- **Algorytm:** `aes-256-gcm`
- **Klucz:** `REPORT_ENCRYPTION_KEY` z `.env` — dokładnie 32 bajty (64 znaki hex). Serwis musi walidować długość klucza przy starcie aplikacji (fail-fast).
- **IV (Initialization Vector):** 12 losowych bajtów (`crypto.randomBytes(12)`) generowanych osobno dla każdego szyfrowania.
- **AAD (Additional Authenticated Data):** `Buffer.from(reportId, 'utf8')` — wiąże szyfrogram kryptograficznie z konkretnym UUID z tabeli `payment_sessions`. Zapobiega użyciu jednego opłaconego `reportId` do odszyfrowania innego raportu.

## Format tokenu (`encryptedPayload`)
Ciąg znaków składający się z 3 części w Base64URL oddzielonych kropką:
`<iv_base64url>.<authTag_base64url>.<ciphertext_base64url>`

## Interfejs serwisu `ReportCryptoService`
1. `encrypt(reportId: string, report: FullAnalysisReport): string`
   - Serializuje `report` do UTF-8 JSON.
   - Szyfruje z losowym 12B IV i `AAD = reportId`.
   - Zwraca token w formacie `iv.authTag.ciphertext`.
2. `decrypt(reportId: string, encryptedPayload: string): FullAnalysisReport`
   - Rozbija token na 3 części; zły format -> `INVALID_ENCRYPTED_PAYLOAD`.
   - Ustawia `decipher.setAAD(Buffer.from(reportId, 'utf8'))` i `decipher.setAuthTag(authTag)`.
   - W razie manipulacji bajtami lub niezgodnego `reportId` -> `decipher.final()` rzuca błąd przechwytywany jako `DECRYPTION_FAILED` (HTTP 400/403).

## Maskowanie wersji darmowej (`createPreview`)
Z pełnego obiektu `FullAnalysisReport` funkcja `createPreview(fullReport)` tworzy obiekt `AnalysisReportPreview`:
- Zachowuje: `reportId`, `createdAt`, `targetMarket`, `language`, `atsParsable`, `hasJobDescription`, `overallScore`, `summary`, `criticalIssues.slice(0, 2)`, `totalCriticalIssuesCount`, `totalBulletRewritesCount`, `totalMissingKeywordsCount`.
- Zeruje / usuwa przed wysłaniem w wersji darmowej: `categories`, pozostałe `criticalIssues`, `missingKeywords`, `bulletRewrites`, `actionPlan`.

## Obowiązkowe przypadki testowe (Vitest)
- Poprawny cykl `encrypt` -> `decrypt` dla tego samego `reportId` zwraca identyczny obiekt.
- Dwa szyfrowania tego samego raportu produkują różne tokeny (unikalny IV).
- Próba odszyfrowania tokenu z innym `reportId` (atak podmiany AAD) rzuca `DECRYPTION_FAILED`.
- Modyfikacja 1 bajtu w `ciphertext` lub `authTag` rzuca `DECRYPTION_FAILED`.
- `createPreview` nie ujawnia więcej niż 2 błędów krytycznych ani żadnych `bulletRewrites`.