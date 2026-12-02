# Global Article URL Uniqueness

An **Article** is uniquely identified across the entire workspace by its canonicalized `url` (`UNIQUE(url)` with `NULLS DISTINCT`), falling back to `(feed_id, external_id)` only when `url` is `NULL`. When a second **Feed** collects an **Article** whose canonical `url` already exists, the first **Feed** retains ownership ("first **Feed** wins") and the duplicate insert is skipped and counted in `skipped_count` for that **Fetch Run**.

## Considered Options

- **Keep per-Feed `(feed_id, external_id)` uniqueness**: Preserves per-**Feed** attribution for syndicated content, but stores duplicate **Articles** when multiple **Feeds** (or differing `<guid>` entries) share the same URL, causing redundant **Saran** generation and duplicate rows in the suggestion-box dataset.
- **Separate `canonical_url` column with `UNIQUE` constraint**: Keeps the raw `url` intact, but adds redundant column storage and requires keeping `url` and `canonical_url` in sync.
- **Canonicalize `url` at ingest + `UNIQUE(url)` (chosen)**: Strips tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`), fragments, and trailing slashes before storing `url` and enforces `UNIQUE(url)` directly on `articles`. Existing duplicates are resolved in migration by keeping the row with the most progressed **Saran** status (`completed` > `no_problem` > `pending` > `error`, tiebreaking by lowest `id`).
