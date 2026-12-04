# 03: Filtered Saran CSV & JSONL Export

**What to build:** Add **Export CSV** and **Export JSONL** actions to the `/saran` page header that download the **Saran** dataset matching the active `/saran` search and filter state. Extend the existing `/api/saran/export` endpoint with a `scope=saran` mode so `/saran` exports respect `query` (on `masalah`, `saran`, `buktiKutipan`), `feedId`, `persona`, `from`/`to` (on `saran.createdAt`), and `sortOrder`, while preserving the existing **Articles** page export behavior unchanged.

**Blocked by:** 02: Saran Searchbar & Filters

**Status:** done

- [ ] `/saran` page header includes **Export CSV** and **Export JSONL** links/buttons pointing to `/api/saran/export` with `scope=saran` and the active filter parameters (`query`, `feedId`, `persona`, `from`, `to`, `sortOrder`).
- [ ] `/api/saran/export` with `scope=saran` filters by `masalah`/`saran`/`buktiKutipan` (`query`), `feedId`, `persona`, and `saran.createdAt` (`from`/`to` in GMT+8), ordered by `sortOrder`.
- [ ] Exported CSV and JSONL payloads preserve the existing dataset schema (`article_url`, `masalah`, `saran`, `bukti_kutipan`, `persona`) and RFC-4180 CSV escaping.
- [ ] `/api/saran/export` without `scope=saran` (used by the **Articles** page) continues to filter by **Article** criteria unchanged.
- [ ] Authentication check (`401` when unauthenticated) and validation (`400` on invalid parameters) apply to `scope=saran` exports.
- [ ] Export core tests and `/saran` UI tests verify filtered export URLs and responses.
