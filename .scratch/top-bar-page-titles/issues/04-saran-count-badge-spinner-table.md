# 04: Saran Count Badge & Spinner Table

**What to build:** The Saran page adopts the count badge and loading spinner. The badge sits after the Generated/Manual scope switch and immediately before the search field, with a hover tooltip reading "N Saran recorded". While loading, the Saran table is replaced by the announced spinner and pagination is hidden. The Saran header wrapper is deleted.

**Blocked by:** 03: Feed History Count Badge & Spinner Table

**Status:** ready-for-agent

- [ ] The Saran filter bar shows the numeric badge after the scope switch and before search, using the server-reported total.
- [ ] Hovering the badge explains "N Saran recorded".
- [ ] While loading, the table is replaced by the spinner and pagination is hidden; empty states stay distinct.
- [ ] The Saran header wrapper and its count/loading text are deleted.
- [ ] Saran route tests replace count-text assertions with badge assertions and no longer expect a page-level heading.
