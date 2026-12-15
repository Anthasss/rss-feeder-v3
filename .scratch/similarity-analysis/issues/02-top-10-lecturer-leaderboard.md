# 02: Top-10 lecturer leaderboard per topic

## What to build

The `similarity_run_rankings` table and migration; detail returns each topic's ten stored ranks joined to SINTA authors; each topic section renders rank, lecturer name, department and headline score in rank order, with empty states. Includes schema, server-core and route tests.

## Blocked by

01-similarity-run-history-and-metadata-page

## Acceptance criteria

- [x] Drizzle schema adds `similarity_run_rankings` table with columns: `run_id` (integer, FK to `similarity_runs` ON DELETE CASCADE), `topic_id` (integer, FK to `topics` ON DELETE RESTRICT), `author_id` (integer, FK to `sinta_authors` ON DELETE RESTRICT), `rank` (integer), `shrunk_score` (numeric/real)
- [x] Primary key `(run_id, topic_id, rank)`, unique constraint `(run_id, topic_id, author_id)`
- [x] Migration creates the table, PK, unique, and FKs with correct delete actions
- [x] Repository extended with ranking query in `getById` detail
- [x] Core `getSimilarityRun` detail payload includes for each topic: `topicId`, `label`, `interpretation`, `prior`, `topLecturers[]` where each has `rank`, `authorId`, `name`, `department`, `shrunkScore`
- [x] Lecturers ordered by `rank` ASC (1–10)
- [x] Server function returns the extended detail
- [x] Route renders a topic section per topic, ordered by topic index (from `topics.topic_index`)
- [x] Each topic section shows label, interpretation, prior
- [x] Each topic section lists top 10 with rank, name, department, score
- [x] Empty state for a topic with no rankings (shows message)
- [x] Schema tests assert table, PK, unique, FKs with RESTRICT/CASCADE
- [x] Server-core tests cover ranking join, ordering, and empty topic
- [x] Route tests mock detail with rankings and assert topic order, lecturer order, fields rendered

## Status

ready-for-agent