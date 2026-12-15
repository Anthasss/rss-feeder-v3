# 01: Similarity Run history and metadata page

## What to build

The `similarity_runs` table and migration, the authenticated list/detail server functions over a repository seam, and the `/similarity` route built like Topic Runs: sidebar title toggling metadata ↔ history, metadata card (method, title language, K, Topic Run id, saran count and topic count joined from the Topic Run), paginated history, URL-selected run, default to newest, refresh, and empty/invalid/not-found/error states. The detail returns the Topic Run's topics for the selected method with label, interpretation and the stored prior. A seeded run is visible end to end. Includes schema, server-core and route tests.

## Blocked by

None (can start immediately)

## Acceptance criteria

- [ ] Drizzle schema adds `similarity_runs` table with columns: `id` (serial PK), `created_at` (timestamp with timezone, default now), `notebook` (text), `notebook_version` (text), `topic_run_id` (integer, FK to `topic_runs` ON DELETE RESTRICT), `method` (text), `title_language` (text), `k_top` (integer), `topic_priors` (jsonb, array of {topicId, prior}), `params` (jsonb), `metrics` (jsonb), `config_hash` (text), `notes` (text)
- [ ] Migration creates the table and the FK with RESTRICT
- [ ] Repository interface `SimilarityRunsRepository` with `list` and `getById` methods
- [ ] Core functions: `listSimilarityRuns(repo, { page, pageSize })` returning `{ runs, total, page, pageSize, totalPages }` ordered by `created_at DESC, id DESC`; `getSimilarityRun(repo, runId)` returning detail with joined Topic Run counts and topics (label, interpretation, prior from `topic_priors`)
- [ ] Validation: `SimilarityRunsValidationError` for invalid page (<1) and invalid run id (non-positive)
- [ ] Server functions `listSimilarityRunsFn` and `getSimilarityRunFn` wrapping core, with auth middleware
- [ ] Page-size constant `SIMILARITY_RUNS_PAGE_SIZE` added to `src/lib/page-sizes.ts`
- [ ] Route `/similarity` (TanStack Start file route) with search param `run` (number, optional)
- [ ] Sidebar component with title "Similarity Analysis" that toggles between metadata card and history list on click
- [ ] Metadata card shows: method, title language, K, Topic Run id, saran count, topic count
- [ ] History list paginated, newest-first, load-more button
- [ ] Selecting a run from history updates URL `run` param and closes history
- [ ] Default to newest run when `run` param absent
- [ ] Refresh button re-fetches the selected run
- [ ] Empty state when no runs exist
- [ ] Invalid run id in URL shows clear message
- [ ] Non-existent run id shows clear message
- [ ] Loading and error states during fetch
- [ ] Schema tests assert table, columns, FK, indexes
- [ ] Server-core tests cover list ordering, pagination, validation, detail assembly, missing run, invalid id
- [ ] Route tests mock server functions and assert metadata fields, title toggle, selection, empty/invalid/not-found/error states

## Status

ready-for-agent