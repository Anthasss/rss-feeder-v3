# Global Article URL Uniqueness Specification

## Problem Statement

Users collecting Indonesian news **Articles** across multiple **Feeds** (such as a main outlet feed and category-specific feeds, or feeds that emit differing `<guid>` values or tracking query parameters for the same story) currently end up with duplicate **Article** rows sharing the same URL in PostgreSQL. Those duplicate **Articles** clutter the **Article** list, trigger redundant **Saran** generation calls against the Gemini API quota, and produce duplicate entries in the exported suggestion-box dataset.

## Solution

Enforce global uniqueness on each **Article**'s canonicalized `url` across the entire workspace (`UNIQUE(url)` with `NULLS DISTINCT`), while keeping `(feed_id, external_id)` uniqueness as the fallback when an **Article** has no URL. Strip common tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`), fragments, and trailing slashes when canonicalizing URLs at parse/ingest time, deduplicate any existing duplicate URLs in a database migration (preserving the most progressed **Saran** state), and use "first **Feed** wins" conflict handling during **Fetch Runs** so duplicate URLs are skipped and counted in `skipped_count`.

## User Stories

1. As a workspace user, I want an **Article** with a given canonical URL to be stored at most once in the database regardless of which **Feed** collected it, so that the same news story never appears twice when I subscribe to overlapping **Feeds**.
2. As a workspace user, I want two **Articles** from the same **Feed** that have different `<guid>` values but point to the same canonical URL to be deduplicated, so that feed publisher `<guid>` inconsistencies do not create duplicate **Articles**.
3. As a workspace user, I want tracking query parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`), URL fragments, and trailing slashes to be stripped from `article.url` before storage and comparison, so that identical articles with different referral/tracking parameters are recognized as the same **Article**.
4. As a workspace user, I want functional query parameters (such as `id`, `page`, or `p`) to be preserved during URL canonicalization, so that distinct articles or paginated URLs are never accidentally collapsed into one.
5. As a workspace user, I want **Articles** without a URL (`url` is `NULL`) to continue to be deduplicated per **Feed** by `(feed_id, external_id)`, so that URL-less feed entries are still stored without false collisions.
6. As a workspace user, I want the first **Feed** that collects a URL to retain ownership of that **Article** ("first **Feed** wins"), so that existing **Article** metadata and **Saran** progress are never overwritten by a later **Feed**.
7. As a workspace user, I want a **Fetch Run** that encounters an **Article** whose canonical URL already exists in another **Feed** to skip inserting it without failing the **Fetch Run** and increment `skipped_count`, so that **Fetch Run** metrics accurately reflect how many items were skipped as duplicates.
8. As a workspace user, I want a single **Fetch Run** batch that contains multiple entries with the same canonical URL to insert the first one and skip the rest cleanly without throwing a database conflict error, so that intra-feed duplicates are handled gracefully.
9. As a workspace user, I want any existing duplicate **Articles** in my database with the same canonical URL to be cleaned up automatically during the schema migration, so that upgrading to the unique URL constraint succeeds cleanly.
10. As a workspace user, I want the migration deduplication to keep the **Article** with the most progressed **Saran** state (`completed` > `no_problem` > `pending` > `error`, breaking ties by lowest `id`) and remove the redundant rows, so that I never lose already-generated **Saran** work.
11. As a workspace user, I want **Saran** generation and dataset exports to process and export each unique article URL only once, so that my Gemini API quota is not wasted and my suggestion-box dataset has no duplicate URLs.

## Implementation Decisions

- **URL Canonicalization**: Extend the feed parser's URL canonicalizer to strip common tracking parameters (`utm_*` prefix, `fbclid`, `gclid`, `mc_cid`, `mc_eid`) in addition to lowercasing scheme/host, stripping `#fragment`, sorting remaining query parameters, and trimming trailing slashes on non-root paths. Apply this canonicalizer to `article.url` itself during feed parsing (not only inside `externalId` derivation).
- **Database Schema**: Add a unique constraint/index on `articles.url` (`NULLS DISTINCT`, standard PostgreSQL `UNIQUE` behavior so multiple `NULL` values remain allowed) alongside the existing `UNIQUE(feed_id, external_id)` constraint.
- **Database Migration**: Before adding `UNIQUE(url)`, normalize existing non-null `articles.url` values (trimming whitespace, stripping fragments, trailing slashes, and tracking parameters), then deduplicate rows sharing the same normalized `url` by keeping the single row ranked highest by **Saran** status (`completed` > `no_problem` > `pending` > `error`) and lowest `id`, deleting the remaining duplicate rows (cascading to any duplicate `saran` rows).
- **Collection Conflict Handling**: Update the Drizzle collection repository's insert operation to call `onConflictDoNothing()` without a single-target restriction so PostgreSQL ignores conflicts on either `UNIQUE(feed_id, external_id)` or `UNIQUE(url)`, including intra-batch duplicates. `collectFeed` continues to compute `skippedCount` as `items.length - addedCount`, preserving "first **Feed** wins" attribution and accurate **Fetch Run** counts.
- **Documentation Alignment**: Reflect global canonical URL uniqueness in the project glossary (`Article` definition) and record the trade-off in ADR `0003-global-article-url-uniqueness`.

## Testing Decisions

Good tests verify external behavior through existing module seams rather than asserting on internal SQL strings or private helpers:

- **URL Canonicalization & Feed Parsing Seam**: Test the feed parser's canonicalizer and XML parser outputs directly with URLs containing `utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`, fragments, and trailing slashes, verifying that tracking params are stripped while functional params (`id`, `page`, `p`) are preserved and `parsedArticle.url` is stored canonicalized. (Prior art: existing feed parser unit tests.)
- **Schema Definition Seam**: Verify that the Drizzle `articles` table metadata defines both the `(feed_id, external_id)` unique constraint and the `url` unique constraint. (Prior art: existing database schema tests.)
- **Collection & Repository Seam**: Test `collectFeed` and the Drizzle collection repository's `insertArticlesIgnoreDuplicates` behavior when:
  - Two different **Feeds** collect an **Article** with the same canonical `url` (first **Feed** keeps the **Article**, second **Feed** skips it and increments `skippedCount`).
  - Multiple `NULL`-URL **Articles** are inserted across **Feeds** (both succeed as long as `(feed_id, external_id)` differs).
  - `onConflictDoNothing()` is invoked without a single `target` so both unique constraints are covered.
  (Prior art: existing collection and repository unit tests.)

## Out of Scope

- Cross-**Feed** attribution tables (e.g., a many-to-many join table tracking every **Feed** that syndicated a given **Article**).
- Content-similarity or fuzzy title deduplication for articles hosted at genuinely different URLs (e.g., syndicated across different domains).
- Merging **Saran** rows across duplicate **Articles** during migration (keeping the highest-progressed **Article**'s **Saran** and cascading-deleting duplicates is sufficient).

## Further Notes

- No external issue tracker (GitHub/Linear) is configured in this workspace; this spec is stored alongside the project's existing specifications in `docs/`.
