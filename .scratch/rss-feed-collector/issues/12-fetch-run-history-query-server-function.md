# 12: Fetch Run history query server function

**What to build:** Provide an authenticated server function returning paginated **Fetch Runs** (25 per page) with **Feed** details, filterable by **Feed**, status, and date range.

**Blocked by:** 01: Neon DB bootstrap & Drizzle schema, 03: Password gate & session auth functions + /login UI, 07: Feed collection, deduplication, & Fetch Run server functions

**Status:** ready-for-agent

- [ ] Returns **Fetch Runs** ordered newest-first with **Feed** title, `status`, `trigger` (`manual` | `cron`), `startedAt`, `durationMs`, `addedCount`, `skippedCount`, and `errorMessage`.
- [ ] Supports filtering by `feedId`, `status` (`success` | `error`), and date range (`from` / `to`).
- [ ] Paginates at 25 **Fetch Runs** per page with total count metadata.
- [ ] Automated tests verify filtering by **Feed**, status, date range, and pagination.
