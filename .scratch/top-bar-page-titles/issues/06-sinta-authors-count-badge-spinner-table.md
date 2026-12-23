# 06: SINTA Authors Count Badge & Spinner Table

**What to build:** The SINTA Authors page adopts the count badge and loading spinner. The badge sits immediately left of the search field with a hover tooltip reading "N Authors", and the table is replaced by the announced spinner (pagination hidden) while loading. The page header block is removed. The import buttons are untouched.

**Blocked by:** 03: Feed History Count Badge & Spinner Table

**Status:** ready-for-agent

- [ ] The SINTA Authors filter bar shows the numeric badge left of search, using the server-reported total.
- [ ] Hovering the badge explains "N Authors".
- [ ] While loading, the table is replaced by the spinner and pagination is hidden; empty states stay distinct.
- [ ] The SINTA Authors header block and its count/loading text are gone.
- [ ] The Import Publications and Import Authors buttons behave exactly as before.
- [ ] SINTA Authors route tests assert the badge and spinner instead of header text.
