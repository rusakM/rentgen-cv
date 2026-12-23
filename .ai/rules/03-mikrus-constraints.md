# .ai/rules/03-mikrus-constraints.md
1. Docelowy serwer to VPS Mikrus o ograniczonym RAM (1–2 GB).
2. Zakaz dodawania ciężkich zależności (Puppeteer, Playwright, Chromium, LibreOffice). Generowanie PDF wyłącznie przez lekkie `pdfmake` w strumieniu pamięci.
3. Kontenery w `docker-compose.yml` muszą mieć jawne limity pamięci (`mem_limit`), Redis z `--maxmemory 64mb --maxmemory-policy allkeys-lru`, PostgreSQL z ograniczonym `shared_buffers=128MB`.