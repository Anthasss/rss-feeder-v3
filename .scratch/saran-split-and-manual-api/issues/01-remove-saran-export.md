# 01: Remove the obsolete Saran export feature

**What to build:** The CSV/JSONL export of Saran is no longer used because the topic-modeling notebook reads PostgreSQL directly. Remove the export buttons from the Saran and Articles pages and delete the export endpoint with its supporting module and tests, so there is one obvious way to get data out (the database).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] No Export CSV / Export JSONL controls remain on the Saran page.
- [ ] No Export CSV / Export JSONL controls remain on the Articles page.
- [ ] The export HTTP route is gone.
- [ ] The export core module and its tests are deleted.
- [ ] Unused export URL builders and export filter state are removed.
- [ ] Download-related route and component tests are removed.
- [ ] `pnpm test` and `pnpm typecheck` pass.
