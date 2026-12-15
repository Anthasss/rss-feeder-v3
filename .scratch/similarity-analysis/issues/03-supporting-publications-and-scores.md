# 03: Supporting publications and scores per lecturer

## What to build

The `similarity_run_ranking_publications` table and migration; detail returns each ranking's supporting publications joined to SINTA publications, with the language-aware title (fallback to original), URL, year and similarity score; the UI nests them under each lecturer and handles missing titles or no publications. Includes schema, server-core and route tests.

## Blocked by

02-top-10-lecturer-leaderboard

## Acceptance criteria

- [ ] Drizzle schema adds `similarity_run_ranking_publications` table with columns: `run_id` (integer), `topic_id` (integer), `rank` (integer), `position` (integer), `publication_id` (integer, FK to `sinta_publications` ON DELETE RESTRICT), `similarity_score` (numeric/real)
- [ ] Primary key `(run_id, topic_id, rank, position)`
- [ ] Foreign key `(run_id, topic_id, rank)` references `similarity_run_rankings(run_id, topic_id, rank)` ON DELETE CASCADE
- [ ] Migration creates the table, PK, and FKs with correct delete actions
- [ ] Repository extended with publication query in `getById` detail
- [ ] Core `getSimilarityRun` detail payload includes for each lecturer: `supportingPublications[]` where each has `position`, `publicationId`, `title` (language-aware: `title_indonesian` / `title_english` / `title` fallback), `url`, `year`, `similarityScore`
- [ ] Publications ordered by `position` ASC
- [ ] Server function returns the extended detail
- [ ] Route nests publications under each lecturer in the topic section
- [ ] Publication title uses run's `title_language` with fallback to original `title`
- [ ] Empty state for lecturer with no publications (shows message, not error)
- [ ] Schema tests assert table, PK, FKs with RESTRICT/CASCADE
- [ ] Server-core tests cover publication join, ordering, language fallback, empty list
- [ ] Route tests mock detail with publications and assert nesting, title selection, empty handling

## Status

ready-for-agent