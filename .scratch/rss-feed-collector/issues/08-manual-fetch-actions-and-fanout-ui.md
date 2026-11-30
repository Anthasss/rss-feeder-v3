# 08: Manual fetch actions & fan-out progress UI

**What to build:** Wire manual collection actions into `/feeds` so users can fetch an individual **Feed** or click "Fetch All Active Feeds" with bounded parallel client fan-out and live per-**Feed** progress.

**Blocked by:** 06: Feeds management UI (/feeds), 07: Feed collection, deduplication, & Fetch Run server functions

**Status:** ready-for-agent

- [ ] Each **Feed** row on `/feeds` has a manual "Fetch" button that shows loading state and displays the resulting `added` / `skipped` summary or error message.
- [ ] Clicking "Fetch All Active Feeds" fans out requests across active **Feeds** in bounded parallel batches (e.g. 3–5 concurrent), skipping disabled **Feeds**.
- [ ] Live per-**Feed** progress (pending, fetching, succeeded with counts, or failed) is visible during a bulk fetch.
- [ ] A reusable fan-out fetch hook/helper is available for the Dashboard (`/`) quick actions.
