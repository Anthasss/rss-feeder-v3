# 01: Neon DB bootstrap & Drizzle schema

**What to build:** Provision a new Neon Postgres project and configure Drizzle ORM with the core schema for **Feeds**, **Articles**, and **Fetch Runs** so data can be persisted and migrated cleanly.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A new Neon Postgres project is created via the Neon CLI and its connection string is configured for local development.
- [ ] Drizzle ORM and `@neondatabase/serverless` are configured with schema definitions for **Feeds**, **Articles**, and **Fetch Runs**.
- [ ] **Articles** enforce a unique constraint on `(feed_id, external_id)` and cascade-delete when their parent **Feed** is deleted.
- [ ] **Fetch Runs** store `status`, `trigger` (`manual` | `cron`), timing (`startedAt`, `finishedAt`, `durationMs`), `addedCount`, `skippedCount`, and `errorMessage`, and cascade-delete when their parent **Feed** is deleted.
- [ ] Initial database migration succeeds against the Neon project.
