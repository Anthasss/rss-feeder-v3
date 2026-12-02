# 01: Single-Article Saran Generation & Detail View

**What to build:** End-to-end single-**Article** **Saran** generation and inspection. A workspace user can open an unprocessed (`pending`) **Article** in the detail drawer, trigger "Generate Saran", and see the resulting **Saran** items (`masalah`, `saran`, `bukti_kutipan`, `persona`)—or a `no_problem` / `error` status—persisted in PostgreSQL. Already-processed **Articles** (`completed` or `no_problem`) cannot be reprocessed, while `error` **Articles** expose an explicit "Retry" action.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] PostgreSQL stores **Saran** (`id`, `articleId` with cascade delete, `masalah`, `saran`, `buktiKutipan`, `persona`, `createdAt`) and tracks per-**Article** `saranStatus` (`pending` | `completed` | `no_problem` | `error`), `saranError`, and `saranProcessedAt` (defaulting to `pending`).
- [ ] Server-side generation scrapes full article text on the fly from `article.url` with SSRF protection, falls back to `contentText` if scraping fails or yields under 200 characters, caps input at 6,000 characters, and never stores full article bodies in PostgreSQL.
- [ ] Gemini API is called via `GEMINI_API_KEY` and `GEMINI_MODEL` (defaulting to `gemini-3.5-flash-lite`) using Structured Outputs (`responseSchema`) and deterministic `1–10` Indonesian personas seeded by `article.url`.
- [ ] Verbatim `bukti_kutipan` verification (≤ 25 words, normalized substring match) and near-duplicate filtering (> 0.9 similarity) run before persisting; empty results mark the **Article** `no_problem`, saved results mark it `completed`, and failures record `error` with `saranError` (propagating `429` / `RESOURCE_EXHAUSTED` cleanly).
- [ ] Already-processed **Articles** (`completed` or `no_problem`) are rejected/skipped by the generation endpoint so Gemini quota is never spent twice on the same **Article**.
- [ ] The **Article** detail drawer displays `saranStatus`, saved **Saran** cards, a "Generate Saran" button for `pending` **Articles**, and a "Retry" button for `error` **Articles**.
- [ ] Core tests cover scraping/SSRF fallback, `quote_ok` + deduplication, persona determinism, status transitions, unprocessed-only guard, and detail drawer UI using injected `fetch` and `generateSaran` seams.
