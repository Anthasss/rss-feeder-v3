# 01: Record and show the Notebook URL (app side)

**What to build:** Every Similarity Run can carry the URL of the notebook that produced it. A new non-nullable `notebook_url` column (default empty string, so older runs read as empty) is added to `similarity_runs`; the run summary/detail payload exposes it; and the sidebar metadata card shows it as an external link that opens in a new tab - or `No URL` for runs saved before the column existed.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A Drizzle migration adds `notebook_url text NOT NULL DEFAULT ''` to `similarity_runs`; the schema test covers the column.
- [ ] `SimilarityRunSummary` and `SimilarityRunDetail` include `notebookUrl`; the list and detail queries select it; the server-core test asserts it round-trips.
- [ ] The sidebar metadata card renders `Notebook URL` as a link (`target="_blank"`, `rel="noreferrer"`) when non-empty, and as `No URL` text when empty; the route test covers both.
- [ ] No other similarity field or sidebar item changes.
- [ ] `pnpm test` and `pnpm typecheck` pass.
