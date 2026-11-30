# 07: Feed collection, deduplication, & Fetch Run server functions

**What to build:** Implement the server-side collection function for a single **Feed** that fetches and parses entries, inserts only new **Articles** without storing duplicates, updates `lastFetchedAt`, and records a **Fetch Run**.

**Blocked by:** 01: Neon DB bootstrap & Drizzle schema, 03: Password gate & session auth functions + /login UI, 04: RSS/Atom parser, HTML sanitizer, & SSRF guard, 05: Feed CRUD server functions

**Status:** ready-for-agent

- [ ] Collecting a **Feed** inserts new **Articles** with `ON CONFLICT DO NOTHING` on `(feed_id, external_id)` so existing **Articles** are never duplicated or overwritten.
- [ ] Each collection records a **Fetch Run** with `status` (`success` | `error`), `trigger` (`manual`), `startedAt`, `finishedAt`, `durationMs`, `addedCount`, `skippedCount`, and `errorMessage`.
- [ ] Successful collection updates the **Feed**'s `lastFetchedAt` timestamp; failed fetches record an `error` **Fetch Run** with the failure reason without crashing.
- [ ] Automated tests via the mocked `fetch` seam verify exact `addedCount`/`skippedCount` across repeated fetches and error **Fetch Run** recording.
