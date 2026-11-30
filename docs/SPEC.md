# RSS Feed Collector Specification

## Problem Statement

Users who follow multiple RSS and Atom **Feeds** need a single, reliable place to subscribe to **Feeds**, collect **Articles** on demand or on a daily schedule without accumulating duplicates, and inspect both the collected **Articles** and the **Fetch Runs** that produced them.

## Solution

A password-protected, single-workspace RSS Feed Collector built with TanStack Start, shadcn/ui (stone + yellow theme with strictly straight `0px` edges), Drizzle ORM on Neon Postgres, and deployed to Vercel with a daily Cron schedule. It provides four main pages—Dashboard (`/`), Feeds (`/feeds`), Articles (`/articles`), and History (`/history`)—plus a `/login` gate.

## User Stories

1. As a workspace user, I want to be prompted for the workspace password on `/login` before accessing any page or action, so that my **Feeds**, **Articles**, and **Fetch Runs** remain private.
2. As a workspace user, I want my login session to persist via an HTTP-only signed cookie, so that I do not have to re-enter the password on every page navigation.
3. As a workspace user, I want to log out from the application header, so that I can end my session on a shared device.
4. As a workspace user, I want to toggle between dark stone (default) and light stone themes in the header, so that I can read comfortably in different lighting conditions.
5. As a workspace user, I want to see total **Feed** counts (active and disabled), total **Article** count, and recent **Fetch Run** activity on the Dashboard (`/`), so that I can assess collector health at a glance.
6. As a workspace user, I want a quick action on `/` and `/feeds` to "Fetch All Active Feeds" with live per-**Feed** progress, so that I can collect new **Articles** across all active **Feeds** without hitting serverless timeouts.
7. As a workspace user, I want a quick action on `/` and `/feeds` to manually fetch an individual **Feed**, so that I can pull updates from a single **Feed** immediately.
8. As a workspace user, I want to add a new RSS or Atom **Feed** URL on `/feeds` and have the server validate and parse it immediately, so that broken or non-feed URLs are rejected upfront and the **Feed** title/description are auto-populated if left blank.
9. As a workspace user, I want to edit an existing **Feed**'s title, URL, or description on `/feeds`, so that I can keep my **Feed** list organized and up to date.
10. As a workspace user, I want to enable or disable a **Feed** on `/feeds`, so that disabled **Feeds** are skipped during "Fetch All Active Feeds" and daily Cron runs without losing their **Articles** or **Fetch Runs**.
11. As a workspace user, I want to delete a **Feed** on `/feeds` with a confirmation dialog, so that the **Feed** and all of its **Articles** and **Fetch Runs** are cleanly removed.
12. As a workspace user, I want duplicate **Articles** within the same **Feed** to be skipped during collection, so that re-fetching a **Feed** never stores duplicate **Articles** and accurately reports `added` vs `skipped` counts.
13. As a workspace user, I want my active **Feeds** to be automatically refetched once per day via a scheduled Cron endpoint, so that new **Articles** are collected even when I do not open the app manually.
14. As a workspace user, I want to search **Articles** on `/articles` by keyword across title, plain-text content, and author, so that I can quickly find relevant **Articles**.
15. As a workspace user, I want to filter **Articles** on `/articles` by **Feed** and date range, and sort by published date or collected date, so that I can narrow down what I want to read.
16. As a workspace user, I want to paginate through **Articles** at 25 items per page on `/articles`, so that large collections remain fast and easy to browse.
17. As a workspace user, I want to click an **Article** on `/articles` to inspect its sanitized HTML content, metadata, and original link in a slide-over detail drawer, so that I can read without losing my current filter or page position.
18. As a workspace user, I want to browse past **Fetch Runs** on `/history` showing status, trigger (`manual` or `cron`), timestamp, duration, added count, skipped count, and error details, so that I can audit collection activity and troubleshoot failures.
19. As a workspace user, I want to filter **Fetch Runs** on `/history` by **Feed**, status (`success` or `error`), and date range with 25-per-page pagination, so that I can quickly isolate failing or recent runs.

## Implementation Decisions

- **Authentication & Authorization**: All UI routes (`/`, `/feeds`, `/articles`, `/history`) and server functions require a valid HMAC-signed HTTP-only session cookie issued by `/login` after verifying `APP_PASSWORD` (`sretomorozsk`). The scheduled Cron endpoint requires `Authorization: Bearer $CRON_SECRET`.
- **Database Schema (Drizzle ORM on Neon Postgres)**:
  - **Feeds**: Stores `id`, `url` (unique), `title`, `description`, `siteUrl`, `isActive`, `lastFetchedAt`, `createdAt`, `updatedAt`.
  - **Articles**: Stores `id`, `feedId` (FK -> `feeds.id` with `ON DELETE CASCADE`), `externalId`, `title`, `url`, `author`, `contentHtml` (sanitized), `contentText` (plain text for search/excerpts), `publishedAt`, `collectedAt`. Enforces a unique constraint on `(feedId, externalId)` so inserts use `ON CONFLICT DO NOTHING` to skip duplicates.
  - **Fetch Runs**: Stores `id`, `feedId` (FK -> `feeds.id` with `ON DELETE CASCADE`), `status` (`success` | `error`), `trigger` (`manual` | `cron`), `startedAt`, `finishedAt`, `durationMs`, `addedCount`, `skippedCount`, `errorMessage`.
- **Article Identity & Sanitization**: `externalId` is derived in priority order from `<guid>` / `<id>`, then canonicalized `<link>`, then a SHA-256 hash of `title + publishedAt`. Feed XML is parsed for both RSS 2.0 and Atom formats; HTML content is sanitized server-side before storage, and a plain-text excerpt is extracted for search and list previews.
- **SSRF Protection**: Server-side feed fetching validates `http:`/`https:` schemes and blocks loopback, link-local, and private network addresses.
- **Fetching Architecture**: Per ADR 0001, manual "Fetch All Active Feeds" fans out from the client in bounded parallel batches (one server call per active **Feed**). Daily automated collection runs at `0 0 * * *` UTC via Vercel Cron hitting `/api/cron/fetch`, which fetches active **Feeds** concurrently with an 8-second per-feed timeout and records a **Fetch Run** (`trigger: 'cron'`) for each.
- **UI & Design System**: Built with TanStack Start and shadcn/ui using the `stone` neutral palette and `yellow` primary accents, with `--radius: 0px` applied globally so all surfaces, controls, inputs, badges, tables, and drawers have strictly straight edges. Dark stone is the default theme with a light/dark toggle in the header.

## Testing Decisions

- **Testing Philosophy**: Tests verify external behavior (HTTP/server-function contracts, database state, deduplication counts, auth enforcement, XML parsing, and HTML sanitization) rather than internal implementation details.
- **Primary Test Seam**: Inject/mock the outbound HTTP `fetch` transport at the XML-retrieval boundary so feed validation, RSS/Atom parsing, SSRF rejection, duplicate skipping, **Fetch Run** recording, Cron execution, and password gating can be tested end-to-end without live network calls.
- **Modules Covered**:
  - Feed parser & HTML sanitizer (RSS 2.0, Atom, malformed XML, XSS stripping, `externalId` fallback chain).
  - Collection & deduplication service (`ON CONFLICT DO NOTHING`, exact `addedCount`/`skippedCount`, error **Fetch Run** recording, cascade delete).
  - Auth & Cron endpoints (cookie signing/verification, unauthorized rejection, `CRON_SECRET` enforcement).

## Out of Scope

- Multi-user accounts, OAuth, or per-user feed isolation.
- OPML import/export, folder/tag hierarchies, or read/unread/star article states.
- Full-text article scraping from external HTML web pages beyond what the RSS/Atom feed provides.
- Sub-daily cron schedules (Vercel Hobby plan supports once-daily cron).

## Further Notes

- No issue tracker or triage label vocabulary is configured in this repository; this spec is saved locally at `docs/SPEC.md`.
