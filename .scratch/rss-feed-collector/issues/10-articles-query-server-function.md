# 10: Articles query server function

**What to build:** Provide an authenticated server function to search, filter, sort, paginate (25 per page), and inspect individual **Articles**.

**Blocked by:** 01: Neon DB bootstrap & Drizzle schema, 03: Password gate & session auth functions + /login UI, 07: Feed collection, deduplication, & Fetch Run server functions

**Status:** ready-for-agent

- [ ] Supports keyword search across **Article** title, plain-text content, and author.
- [ ] Supports filtering by `feedId` and date range (`from` / `to`), and sorting by `publishedAt` or `collectedAt` (ascending or descending).
- [ ] Returns 25 **Articles** per page along with total count and page metadata.
- [ ] Supports fetching a single **Article**'s full sanitized HTML content and metadata for the detail view.
- [ ] Automated tests verify search, filtering, sorting, and pagination behavior.
