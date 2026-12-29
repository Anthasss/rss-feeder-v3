# Gemini Saran Generation & Suggestion-Box Dataset Specification

## Problem Statement

Users collecting Indonesian news **Articles** from RSS and Atom **Feeds** previously had to run a separate Google Colab notebook with a local quantized language model to transform **Articles** into citizen-style **Saran** for a suggestion-box (*kotak saran*) dataset. That workflow was manual, kept generated **Saran** only in Colab memory, had no tracking of which **Articles** were already processed, and offered no in-app inspection, automation, or dataset export.

## Solution

Integrate **Saran** generation directly into the password-protected RSS Feed Collector web application using the Gemini API (configurable via `GEMINI_MODEL`, validated on `gemini-3.5-flash-lite`). The system processes one **Article** per Gemini request—scraping full article text on the fly from `article.url` with fallback to `contentText`—verifies verbatim quotes, persists **Saran** and per-**Article** processing status in PostgreSQL, supports both rate-limited manual generation in the UI and bounded automatic generation after the daily Cron collection, and provides CSV and JSONL dataset exports.

## User Stories

1. As a workspace user, I want generated **Saran** to be stored in PostgreSQL linked to their source **Article**, so that my suggestion-box dataset persists across sessions and never needs to be regenerated from scratch.
2. As a workspace user, I want each **Article** to track its **Saran** processing status (`pending`, `completed`, `no_problem`, `error`), so that only unprocessed **Articles** (`pending`) are sent to the Gemini API and already-processed **Articles** (`completed` or `no_problem`) are never reprocessed.
3. As a workspace user, I want **Articles** that contain no public or civic problem (such as ceremonial, sports, or entertainment news) to be marked `no_problem` with zero **Saran**, so that my dataset stays focused on actionable civic problems.
4. As a workspace user, I want the server to scrape the full article text from `article.url` on the fly during **Saran** generation and fall back to the stored RSS `contentText` if scraping fails or returns too little text, so that **Saran** are based on full news content without bloating the database.
5. As a workspace user, I want every generated **Saran** to include `masalah` (neutral problem statement), `saran` (citizen-style suggestion), `bukti_kutipan` (verbatim quote from the article), and `persona`, so that each row is grounded and stylistically diverse.
6. As a workspace user, I want any **Saran** whose `bukti_kutipan` cannot be verified verbatim in the article text (or exceeds 25 words) to be dropped automatically before saving, so that hallucinated problems are excluded from the dataset.
7. As a workspace user, I want near-duplicate **Saran** within the same **Article** to be filtered out before saving, so that the dataset avoids repetitive suggestions.
8. As a workspace user, I want the number of **Saran** (`5` to `10`, capped to the current Persona catalog size) and the assigned Indonesian **Personas** per **Article** to be deterministically seeded by `article.url` for a fixed catalog state, so that reprocessing an **Article** produces consistent persona diversity while reflecting catalog edits without a deploy.
9. As a workspace user, I want to trigger "Generate Saran" manually from the UI strictly for unprocessed (`pending`) **Articles** and see live per-**Article** progress, so that I can backfill or test **Saran** generation without wasting quota on already-processed **Articles** or hitting serverless timeouts.
10. As a workspace user, I want manual batch generation to pace requests to stay safely under the Gemini Free Tier RPM limit (e.g., ~14 RPM), so that I do not immediately trigger `429` rate-limit errors.
11. As a workspace user, I want batch generation to pause/stop cleanly if Gemini returns a `429` / `RESOURCE_EXHAUSTED` error, keeping all previously generated **Saran** saved and leaving remaining **Articles** as `pending`, so that I can resume on the next run without losing progress.
12. As a workspace user, I want the daily `/api/cron/fetch` job to automatically run a small, bounded batch of **Saran** generation for newly collected `pending` **Articles** (within serverless execution time limits), so that my dataset grows automatically each day.
13. As a workspace user, I want to inspect generated **Saran** (and processing status / error details) for any **Article** inside the **Article** detail view and filter **Articles** by **Saran** status, so that I can audit output quality directly in the app.
14. As a workspace user, I want to see summary **Saran** counts (total **Saran**, `pending`, `completed`, `no_problem`, `error` **Articles**) on the Dashboard, so that I can monitor dataset progress at a glance.
15. As a workspace user, I want to export the collected **Saran** dataset as **CSV** or **JSONL** (with `article_url`, `masalah`, `saran`, `bukti_kutipan`, and `persona`, optionally filtered by **Feed** or date range), so that I can use it immediately in downstream ML/research workflows.
16. As a workspace user, I want an explicit "Retry" action for `error` **Articles** (while `completed` and `no_problem` **Articles** remain locked against reprocessing), so that transient scraping or API failures can be recovered without risking duplicate work.

## Implementation Decisions

- **Domain Language & ADR**: Uses **Feed**, **Article**, **Fetch Run**, and **Saran** as defined in `GLOSSARY.md`, following ADR 0002 (1 **Article** per Gemini request + on-the-fly full-text scraping).
- **Database Schema (Drizzle ORM on Neon Postgres)**:
  - **Saran table (`saran`)**: Stores `id`, `articleId` (FK -> `articles.id` with `ON DELETE CASCADE`), `masalah`, `saran`, `buktiKutipan`, `persona`, and `createdAt`.
  - **Articles status columns**: Adds `saranStatus` enum (`pending` | `completed` | `no_problem` | `error`, defaulting to `pending`), `saranError` (nullable text), and `saranProcessedAt` (nullable timestamp) on `articles`, indexed on `saranStatus` for fast pending-queue queries.
- **Environment Configuration**: Uses `GEMINI_API_KEY` (server-side only) and `GEMINI_MODEL` (defaulting to `gemini-3.5-flash-lite`).
- **On-the-Fly Full-Text Scraping**: Reuses the existing SSRF-safe outbound HTTP fetching guardrails to fetch `article.url`, strips non-content tags (`script`, `style`, `noscript`, `aside`, `footer`, `nav`), extracts paragraph text (`> 40` chars), and falls back to `article.contentText` if the scraped text is under 200 chars or fails. Input text is capped at 6,000 chars and is never persisted to PostgreSQL.
- **Gemini Structured Outputs & Validation**:
  - Calls the Gemini API (`@google/genai`) with `responseMimeType: "application/json"` and a strict `responseSchema` for `{ saran_list: [{ masalah, saran, bukti_kutipan }] }`.
  - Deterministically picks `N` (`5..10`) and `N` distinct **Personas** loaded from the database `personas` table (ordered by ascending `id`) using a seeded PRNG keyed by `article.url`. The ceiling of `10` stays fixed so the generated JSON fits the Gemini output-token budget (`3000` tokens) even when the Persona catalog grows larger. Determinism is relative to the current catalog state (contents and id order). When fewer than the planned `N` **Personas** exist, `N` is capped to `min(plannedN, catalog size)`. When zero **Personas** exist, generation fails fast with a validation error before calling Gemini and leaves the **Article** `pending` and retryable. Existing **Generated Saran** retain their recorded `persona` text snapshot and are unaffected by catalog edits or deletes.
  - Runs verbatim quote verification (`bukti_kutipan` ≤ 25 words and normalized substring match against the article text) and sequence-similarity deduplication (> 0.9 similarity dropped).
  - Marks the **Article** `no_problem` when Gemini returns an empty `saran_list` (or `completed` when **Saran** are saved; if all returned items fail quote verification, records `no_problem` or `error` consistently).
- **Execution & Rate-Limit Pacing**:
  - **Unprocessed-only guard**: Both single-**Article** generation and batch/Cron queries only process **Articles** that have not been processed into **Saran** yet (`pending`, plus explicit single-**Article** retry for `error`). Already-processed **Articles** (`completed` or `no_problem`) are skipped/rejected so Gemini quota is never spent twice on the same **Article**.
  - **Manual UI generation**: Lists `pending` **Article** IDs, then fans out one server call per **Article** from the client with ~4.3s pacing (~14 RPM) so each request stays well within Vercel serverless timeouts and Free Tier RPM limits. Stops immediately if a `429` / `RESOURCE_EXHAUSTED` response is returned.
  - **Daily Cron integration**: After `/api/cron/fetch` finishes collecting **Feeds**, it processes a small bounded batch of `pending` **Articles** (e.g., up to 3–5 **Articles** within remaining execution budget) and stops cleanly on `429` or timeout.
- **Dataset Export**: Authenticated export endpoint/server action streams **Saran** joined with `articles.url` as `CSV` (RFC-4180 escaped) or `JSONL` with columns `article_url`, `masalah`, `saran`, `bukti_kutipan`, and `persona`.

## Testing Decisions

- **Testing Philosophy**: Tests verify observable behavior—HTTP/server-function contracts, database state transitions, quote verification, deduplication, rate-limit `429` stopping, and CSV/JSONL export output—without coupling to internal implementation details.
- **Primary Test Seams**:
  1. **Outbound HTTP `fetch` seam** (reusing the existing seam from `collect-core` and `cron-core`): Stubs article HTML responses, timeouts, and SSRF-blocked URLs to verify on-the-fly full-text extraction and fallback to `contentText`.
  2. **Gemini generator seam** (a single injected `generateSaran` function at the **Saran** service boundary): Returns mock structured `saran_list` payloads or throws `429` / API errors so quote verification, near-duplicate filtering, persona determinism, `pending` → `completed` / `no_problem` / `error` transitions, and Cron bounded batching are tested end-to-end without live Gemini API calls.
- **Modules Covered**:
  - **Saran** generation & validation core (seeded persona planning, `quote_ok`, deduplication, status transitions, `429` error propagation).
  - Full-text scraper & SSRF guard (HTML paragraph extraction, `contentText` fallback).
  - Cron integration (bounded post-fetch **Saran** batching, clean stop on `429`).
  - Export & UI routes (CSV/JSONL formatting, Articles/Dashboard **Saran** status display and manual generation fan-out).
- **Prior Art**: Existing Vitest + Testing Library suites for `collect-core`, `cron-core`, `articles-core`, and route component tests.

## Out of Scope

- Persisting scraped full article HTML or full plain text in PostgreSQL.
- Packing multiple **Articles** into a single Gemini API prompt.
- Running local HuggingFace/PyTorch models inside the web application.
- Manual inline editing, moderation, or human-rating UI for individual **Saran** rows.

## Further Notes

- Builds on [SPEC.md](file:///home/anthasss/Tugas%20Akhir/Code/rss_feeder_v3/docs/SPEC.md), [GLOSSARY.md](file:///home/anthasss/Tugas%20Akhir/Code/rss_feeder_v3/GLOSSARY.md), and [0002-gemini-saran-generation-and-on-the-fly-scraping.md](file:///home/anthasss/Tugas%20Akhir/Code/rss_feeder_v3/docs/adr/0002-gemini-saran-generation-and-on-the-fly-scraping.md).
- No external issue tracker is configured in this repository; this specification is saved locally at `docs/SPEC-GEMINI-SARAN.md`.
