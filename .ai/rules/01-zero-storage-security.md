# .ai/rules/01-zero-storage-security.md
1. ZERO DANYCH OSOBOWYCH NA SERWERZE: Zabrania się zapisywania plików PDF, wyekstrahowanego tekstu CV, treści raportu (jawnej ani zaszyfrowanej) oraz adresów e-mail użytkowników w PostgreSQL, Redisie lub na dysku serwera.
2. OCHRONA PAMIĘCI RAM PRZED UPLOADEM: Weryfikacja Cloudflare Turnstile (nagłówek HTTP `X-Turnstile-Token`) oraz sprawdzenie Redis Rate Limitera (z `app.set('trust proxy', 1)` dla poprawnego `req.ip` za Nginx/Cloudflare) MUSZĄ wykonać się PRZED uruchomieniem Multera. Multer MUSI używać wyłącznie `multer.memoryStorage()` z limitem 5 MB, MIME `application/pdf` oraz weryfikacją magic bytes (`%PDF-`).
3. Do logów aplikacji (console/pino/winston) NIGDY nie wolno wypisywać treści CV, promptów z danymi użytkownika, payloadu raportu ani adresu e-mail.
4. Szyfrowanie raportu przed wysłaniem do klienta MUSI używać AES-256-GCM z losowym 12-bajtowym IV oraz `reportId` ustawionym jako AAD (Additional Authenticated Data), aby uniemożliwić podmianę zaszyfrowanego ładunku między raportami.
5. Wszystkie dane wejściowe HTTP i WebSocket muszą być walidowane schematami Joi na brzegu systemu przed przekazaniem do serwisów.
