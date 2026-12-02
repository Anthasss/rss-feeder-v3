# 04: CSV & JSONL Dataset Export

**What to build:** Authenticated **CSV** and **JSONL** dataset export so the workspace user can download their collected **Saran** (`article_url`, `masalah`, `saran`, `bukti_kutipan`, `persona`) directly from the web app, optionally filtered by **Feed** or date range.

**Blocked by:** 01: Single-Article Saran Generation & Detail View

**Status:** ready-for-agent

- [ ] Authenticated export endpoint supports `format=csv` (RFC-4180 escaped with header row) and `format=jsonl` (one JSON object per line), outputting `article_url`, `masalah`, `saran`, `bukti_kutipan`, and `persona`.
- [ ] Export supports optional **Feed** and `GMT+8` date-range filters matching the Articles list filters.
- [ ] UI provides "Export CSV" and "Export JSONL" download actions.
- [ ] Tests verify auth enforcement, CSV escaping (quotes, commas, newlines), JSONL formatting, and filter behavior.
