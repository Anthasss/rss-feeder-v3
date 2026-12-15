# 03: Supporting publications and scores per lecturer

## What to build

The `similarity_run_ranking_publications` table and migration; detail returns each ranking's supporting publications joined to SINTA publications, with the language-aware title (fallback to original), URL, year and similarity score; the UI nests them under each lecturer and handles missing titles or no publications. Includes schema, server-core and route tests.

## Blocked by

02-top-10-lecturer-leaderboard

## Acceptance criteria

- [x] Drizzle schema adds `similarity_run_ranking_publications` table with columns: `run_id` (integer), `topic_id` (integer), `rank` (integer), `position` (integer), `publication_id` (integer, FK to `sinta_publications` ON DELETE RESTRICT), `similarity_score` (numeric/real)
- [x] Primary key `(run_id, topic_id, rank, position)`
- [x] Foreign key `(run_id, topic_id, rank)` references `similarity_run_rankings(run_id, topic_id, rank)` ON DELETE CASCADE
- [x] Migration creates the table, PK, and FKs with correct delete actions
- [x] Repository extended with publication query in `getById` detail
- [x] Core `getSimilarityRun` detail payload includes for each lecturer: `supportingPublications[]` where each has `position`, `publicationId`, `title` (language-aware: `title_indonesian` / `title_english` / `title` fallback), `url`, `year`, `similarityScore`
- [x] Publications ordered by `position` ASC
- [x] Server function returns the extended detail
- [x] Route nests publications under each lecturer in the topic section
- [x] Publication title uses run's `title_language` with fallback to original `title`
- [x] Empty state for lecturer with no publications (shows message, not error)
- [x] Schema tests assert table, PK, FKs with RESTRICT/CASCADE
- [x] Server-core tests cover publication join, ordering, language fallback, empty list
- [x] Route tests mock detail with publications and assert nesting, title selection, empty handling

## Status

ready-for-agent