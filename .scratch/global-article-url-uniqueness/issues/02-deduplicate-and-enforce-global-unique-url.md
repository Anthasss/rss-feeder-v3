# 02: Deduplicate Existing Articles & Enforce Global `UNIQUE(url)`

**What to build:** The database schema and migration normalize existing non-null **Article** URLs, remove duplicate **Articles** sharing the same canonical URL while preserving the row with the most progressed **Saran** work, and enforce a global `UNIQUE(url)` (`NULLS DISTINCT`) constraint alongside `UNIQUE(feed_id, external_id)`.

**Blocked by:** 01: Canonicalize Article URLs at Ingest (Strip Tracking Params)

**Status:** ready-for-agent

- [ ] A database migration normalizes existing non-null `articles.url` values (trimming, stripping fragments, trailing slashes, and tracking params) before deduplicating.
- [ ] Existing duplicate **Articles** sharing the same normalized `url` are deduplicated in the migration by keeping the single row with the highest **Saran** status priority (`completed` > `no_problem` > `pending` > `error`, tiebreaking by lowest `id`) and deleting the rest (cascading any duplicate **Saran** rows).
- [ ] The Drizzle `articles` schema and migration define `UNIQUE(url)` (`NULLS DISTINCT` so multiple `NULL` URLs remain allowed) alongside `UNIQUE(feed_id, external_id)`.
- [ ] Schema unit tests verify both unique constraints are present on `articles`.
