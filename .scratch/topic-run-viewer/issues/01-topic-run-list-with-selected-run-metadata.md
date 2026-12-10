# 01: Topic Run list with selected run metadata

**What to build:** A `/topics` page reachable from a new "Topics" nav entry. The sidebar lists saved **Topic Runs** newest first as compact entries (date, **Saran** count, topic count); selecting one puts `?run=<id>` in the URL and shows that run's metadata in the main area. With no `run` param the newest run is auto-selected, and an empty database shows an empty state. This ticket cuts the full path - Postgres query, authenticated server functions, route, UI, tests - so the page is demoable on its own.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A "Topics" nav entry sits between Saran and History and opens the `/topics` route, which is covered by the existing login gate.
- [ ] The sidebar lists **Topic Runs** newest first (`createdAt` descending, `id` descending), 25 per page, each entry showing the creation time, **Saran** count, and topic count.
- [ ] Selecting a run writes `?run=<id>` to the URL; the selection survives refresh and responds to browser back/forward.
- [ ] With no `run` search param, the newest run is auto-selected.
- [ ] The main area shows the selected run's metadata card: created time, **Saran** count, topic count, top-word count, LLM model, and hyperparameters as a key/value grid (raw key names and values for unknown keys, raw JSON fallback when the value is not a plain object).
- [ ] Timestamps are formatted with the existing GMT+8 date-time helpers.
- [ ] An empty state is shown when no **Topic Run** has been saved yet.
- [ ] The server core exposes `listTopicRuns` and `getTopicRun` over an in-memory-testable repository, with a Drizzle implementation; both authenticated server functions validate positive-integer page and run id inputs.
- [ ] Server core tests cover newest-first ordering with id tie-break, pagination metadata, empty list, missing run returning null, and validation errors for `page < 1` and non-positive run ids.
- [ ] Route tests (with the router and server functions mocked) cover sidebar rendering, auto-selection, `?run=` selection, and metadata display.
- [ ] `pnpm typecheck`, `pnpm test`, and `pnpm health` pass.
