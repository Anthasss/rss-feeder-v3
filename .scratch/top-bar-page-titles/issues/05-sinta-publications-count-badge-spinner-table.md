# 05: SINTA Publications Count Badge & Spinner Table

**What to build:** The SINTA Publications page adopts the count badge and loading spinner. The badge sits immediately left of the search field with a hover tooltip reading "N Publications", and the table is replaced by the announced spinner (pagination hidden) while loading. The page header block is removed.

**Blocked by:** 03: Feed History Count Badge & Spinner Table

**Status:** ready-for-agent

- [ ] The Publications filter bar shows the numeric badge left of search, using the server-reported total.
- [ ] Hovering the badge explains "N Publications".
- [ ] While loading, the table is replaced by the spinner and pagination is hidden; empty states stay distinct.
- [ ] The Publications header block and its count/loading text are gone.
- [ ] Publications route tests assert the badge and spinner instead of header text.
