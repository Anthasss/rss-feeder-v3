# 03: Skip Duplicate URLs During Feed Collection ("First Feed Wins")

**What to build:** During a **Fetch Run**, inserting **Articles** ignores conflicts on either `(feed_id, external_id)` or `url` so that the first **Feed** retains ownership of a collected URL, cross-**Feed** and intra-batch duplicate URLs are skipped cleanly without errors, and `skipped_count` accurately reflects the skipped items.

**Blocked by:** 02: Deduplicate Existing Articles & Enforce Global `UNIQUE(url)`

**Status:** ready-for-agent

- [ ] Collection repository insertion uses `onConflictDoNothing()` without a single-target restriction so conflicts on either `UNIQUE(feed_id, external_id)` or `UNIQUE(url)` (including intra-batch duplicates) are ignored.
- [ ] When **Feed** B collects an **Article** whose canonical `url` was already collected by **Feed** A, **Feed** A's **Article** and **Saran** state remain untouched ("first **Feed** wins"), **Feed** B's **Fetch Run** succeeds, and `skipped_count` increments accordingly.
- [ ] Multiple `NULL`-URL **Articles** across different **Feeds** (or different `external_id`s) continue to be stored without false conflicts.
- [ ] Collection and repository tests verify cross-**Feed** duplicate URL skipping, `skippedCount` accounting, `NULL` URL handling, and targetless `onConflictDoNothing()` invocation.
