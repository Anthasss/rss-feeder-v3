# 05: Remove Date & Sort Controls from Saran Filter Bar

**What to build:** Remove the **From**, **To**, and **Sort Order** controls from the `/saran` filter bar, active-filter tracking, **Clear filters** reset state, and **Export CSV** / **Export JSONL** query parameters. Keep the searchbar (`masalah`, `saran`, `buktiKutipan`), **Feed** dropdown, **Persona** dropdown, **Clear filters** button, and newest-first default ordering (`createdAt` descending), while leaving backend listing and `/api/saran/export` (`scope=saran`) parameters and export schema unchanged.

**Blocked by:** 04: Reorder Saran Table Columns & Link Bukti Kutipan

**Status:** ready-for-agent

- [ ] The `/saran` filter bar no longer renders **From** date, **To** date, or **Sort Order** inputs.
- [ ] Searchbar, **Feed** dropdown, and **Persona** dropdown continue to filter `/saran` rows and reset pagination to page 1.
- [ ] **Clear filters** appears only when search query, **Feed**, or **Persona** differs from defaults, and resets those controls.
- [ ] `/saran` requests and **Export CSV** / **Export JSONL** links pass `scope=saran` with only `query`, `feedId`, and `persona` (no `from`, `to`, or `sortOrder`), and rows remain sorted newest first by default.
- [ ] Backend `listSaran` and `/api/saran/export` (`scope=saran`) continue to support their existing parameters and export schema (`article_url`, `masalah`, `saran`, `bukti_kutipan`, `persona`) without regression.
- [ ] `/saran` UI route tests verify the removed controls, active-filter reset behavior, and updated export URLs.
